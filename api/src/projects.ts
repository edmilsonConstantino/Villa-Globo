import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import { db } from './db';
import { currentUser, requireAuth, requireRole, type SessionUser } from './auth';
import { notificar } from './shared';

type AuthRequest = Request & { user?: SessionUser };

const TEMAS = [
  'ambiente',
  'educacao',
  'cultura',
  'tecnologia',
  'saude',
  'direitos_humanos',
  'empreendedorismo',
  'outros',
] as const;

const ESTADOS = ['rascunho', 'pendente', 'publicado', 'arquivado', 'rejeitado'] as const;

const TEMA_ALIAS: Record<string, string> = {
  'direitos-humanos': 'direitos_humanos',
  direito_humanos: 'direitos_humanos',
  direitos_humanos: 'direitos_humanos',
  outro: 'outros',
};

const clean = (value: unknown, max = 200) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

const normalizarTema = (value: unknown): string | null => {
  const raw = clean(value, 40).toLowerCase();
  const tema = TEMA_ALIAS[raw] ?? raw;
  return (TEMAS as readonly string[]).includes(tema) ? tema : null;
};

const utilizador = (req: Request): SessionUser => (req as AuthRequest).user!;

const podeModerar = (user: SessionUser | null) =>
  Boolean(user && (user.papel === 'moderador_comunidade' || user.papel === 'gestor'));

const lerNumero = (
  value: unknown,
  campo: string,
  { min = 0 }: { min?: number } = {}
): { ok: true; value: number | null } | { ok: false; error: string } => {
  if (value === undefined || value === null || value === '') return { ok: true, value: null };
  const n = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
  if (!Number.isFinite(n)) return { ok: false, error: `O campo ${campo} tem de ser um número.` };
  if (n < min) return { ok: false, error: `O campo ${campo} não pode ser negativo.` };
  return { ok: true, value: n };
};

/** Lê o território do corpo (id, slug, iso2 ou territorio_id) e valida na base. */
function lerTerritorio(
  body: Record<string, unknown>
): { ok: true; id: string | null; pais: boolean } | { ok: false; error: string } {
  const id = clean(body.territorio_id, 80) || clean(body.pais_id, 80);
  const slug = clean(body.pais_slug, 80);
  const iso2 = clean(body.pais_iso2, 4);
  if (!id && !slug && !iso2) return { ok: true, id: null, pais: false };

  const row = db
    .prepare(
      `select id, kind from territory
        where id = @id or slug = @slug or lower(iso2) = lower(@iso2)`
    )
    .get({ id: id || '__', slug: slug || '__', iso2: iso2 || '__' }) as
    | { id: string; kind: string }
    | undefined;

  if (!row) return { ok: false, error: 'Território não encontrado.' };
  return { ok: true, id: row.id, pais: row.kind === 'pais' };
}

const SELECT_PROJECT = `
  select p.id, p.nome, p.tema, p.descricao, p.territorio_id, p.pais_id,
         p.objetivo, p.progresso, p.orcamento, p.estado, p.criador_id,
         p.criado_em, p.atualizado_em,
         u.nome as criador_nome,
         t.nome as territorio_nome, t.slug as territorio_slug,
         t.iso2 as territorio_iso2, t.bandeira_url as territorio_bandeira,
         t.regiao as territorio_regiao,
         (select count(*) from impact_metric m where m.projeto_id = p.id) as medicoes,
         (select coalesce(sum(m.valor), 0) from impact_metric m where m.projeto_id = p.id) as valor_total
    from project p
    left join profile u on u.id = p.criador_id
    left join territory t on t.id = coalesce(p.pais_id, p.territorio_id)
`;

function lerProjeto(id: string): Record<string, unknown> | null {
  const row = db.prepare(`${SELECT_PROJECT} where p.id = ?`).get(id) as
    | Record<string, unknown>
    | undefined;
  return row ?? null;
}

function lerMetricas(projetoId: string) {
  return db
    .prepare(
      `select m.id, m.projeto_id, m.territorio_id, m.nome, m.valor, m.unidade,
              m.medicao_data, m.criado_em,
              t.nome as territorio_nome, t.iso2 as territorio_iso2,
              t.bandeira_url as territorio_bandeira
         from impact_metric m
         left join territory t on t.id = m.territorio_id
        where m.projeto_id = ?
        order by m.medicao_data desc, m.criado_em desc, m.rowid desc`
    )
    .all(projetoId);
}

export const projectsRouter = Router();

// ---------- Listar projetos ----------
// Por omissão devolve só os publicados. Moderadores e gestores podem pedir
// ?estado=pendente|rascunho|arquivado|rejeitado.
projectsRouter.get('/', (req, res) => {
  const user = currentUser(req);
  const estadoPedido = typeof req.query.estado === 'string' ? req.query.estado.trim() : '';
  const estado = estadoPedido || 'publicado';

  if (!(ESTADOS as readonly string[]).includes(estado)) {
    res.status(400).json({ error: 'Estado inválido.' });
    return;
  }
  if (estado !== 'publicado' && !podeModerar(user)) {
    if (!user) {
      res.status(401).json({ error: 'Precisas de entrar para ver estes projetos.' });
      return;
    }
    res.status(403).json({ error: 'A tua conta não tem permissão para isto.' });
    return;
  }

  const where: string[] = ['p.estado = @estado'];
  const params: Record<string, unknown> = { estado };

  const tema = normalizarTema(req.query.tema);
  if (req.query.tema && tema) {
    where.push('p.tema = @tema');
    params.tema = tema;
  }

  const pais = typeof req.query.pais === 'string' ? req.query.pais.trim() : '';
  if (pais) {
    where.push('(t.slug = @pais or lower(t.iso2) = lower(@pais))');
    params.pais = pais;
  }

  const rows = db
    .prepare(`${SELECT_PROJECT} where ${where.join(' and ')} order by p.criado_em desc`)
    .all(params);
  res.json({ data: rows });
});

// ---------- Criar projeto ----------
// Criador pode guardar como rascunho ou enviar como pendente de aprovação.
projectsRouter.post('/', requireAuth, (req, res) => {
  const user = utilizador(req);
  const body = (req.body ?? {}) as Record<string, unknown>;

  const nome = clean(body.nome, 120);
  const tema = normalizarTema(body.tema);
  const descricao = clean(body.descricao, 4000);
  const estado = clean(body.estado, 20) || 'pendente';

  if (nome.length < 2) {
    res.status(400).json({ error: 'Escreve o nome do projeto.' });
    return;
  }
  if (!tema) {
    res.status(400).json({ error: 'Escolhe um tema válido para o projeto.' });
    return;
  }
  if (estado !== 'rascunho' && estado !== 'pendente') {
    res.status(400).json({ error: 'O projeto novo só pode ficar como rascunho ou pendente.' });
    return;
  }

  const territorio = lerTerritorio(body);
  if ('error' in territorio) {
    res.status(400).json({ error: territorio.error });
    return;
  }

  const objetivo = lerNumero(body.objetivo, 'objetivo');
  if ('error' in objetivo) {
    res.status(400).json({ error: objetivo.error });
    return;
  }
  const orcamento = lerNumero(body.orcamento, 'orcamento');
  if ('error' in orcamento) {
    res.status(400).json({ error: orcamento.error });
    return;
  }

  const id = crypto.randomUUID();
  db.prepare(
    `insert into project
       (id, nome, tema, territorio_id, descricao, objetivo, orcamento, estado, criador_id, pais_id)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    nome,
    tema,
    territorio.id,
    descricao || null,
    objetivo.value,
    orcamento.value,
    estado,
    user.id,
    territorio.pais ? territorio.id : null
  );

  res.status(201).json({ data: lerProjeto(id) });
});

// ---------- Ver um projeto ----------
projectsRouter.get('/:id', (req, res) => {
  const user = currentUser(req);
  const projeto = lerProjeto(req.params.id);
  if (!projeto) {
    res.status(404).json({ error: 'Projeto não encontrado.' });
    return;
  }

  if (projeto.estado !== 'publicado') {
    if (!user) {
      res.status(401).json({ error: 'Precisas de entrar para ver este projeto.' });
      return;
    }
    if (projeto.criador_id !== user.id && !podeModerar(user)) {
      res.status(403).json({ error: 'A tua conta não tem permissão para isto.' });
      return;
    }
  }

  res.json({ data: { ...projeto, metricas: lerMetricas(String(projeto.id)) } });
});

// ---------- Editar projeto ----------
// O criador edita enquanto está em rascunho ou pendente e só pode alternar
// entre esses dois estados. Moderador/gestor edita qualquer projeto e estado.
projectsRouter.patch('/:id', requireAuth, (req, res) => {
  const user = utilizador(req);
  const body = (req.body ?? {}) as Record<string, unknown>;
  const atual = db.prepare('select * from project where id = ?').get(req.params.id) as
    | {
        id: string;
        criador_id: string | null;
        estado: string;
        nome: string;
        tema: string;
        descricao: string | null;
        objetivo: number | null;
        orcamento: number | null;
        progresso: number;
        territorio_id: string | null;
        pais_id: string | null;
      }
    | undefined;

  if (!atual) {
    res.status(404).json({ error: 'Projeto não encontrado.' });
    return;
  }

  const moderador = podeModerar(user);
  if (atual.criador_id !== user.id && !moderador) {
    res.status(403).json({ error: 'A tua conta não tem permissão para isto.' });
    return;
  }
  if (!moderador && atual.estado !== 'rascunho' && atual.estado !== 'pendente') {
    res.status(409).json({
      error: `O projeto está "${atual.estado}" e já não pode ser editado pelo criador.`,
    });
    return;
  }

  const sets: string[] = [];
  const params: Record<string, unknown> = { id: atual.id };

  if (body.nome !== undefined) {
    const nome = clean(body.nome, 120);
    if (nome.length < 2) {
      res.status(400).json({ error: 'Escreve o nome do projeto.' });
      return;
    }
    sets.push('nome = @nome');
    params.nome = nome;
  }

  if (body.tema !== undefined) {
    const tema = normalizarTema(body.tema);
    if (!tema) {
      res.status(400).json({ error: 'Escolhe um tema válido para o projeto.' });
      return;
    }
    sets.push('tema = @tema');
    params.tema = tema;
  }

  if (body.descricao !== undefined) {
    sets.push('descricao = @descricao');
    params.descricao = clean(body.descricao, 4000) || null;
  }

  if (body.objetivo !== undefined) {
    const objetivo = lerNumero(body.objetivo, 'objetivo');
    if ('error' in objetivo) {
      res.status(400).json({ error: objetivo.error });
      return;
    }
    sets.push('objetivo = @objetivo');
    params.objetivo = objetivo.value;
  }

  if (body.orcamento !== undefined) {
    const orcamento = lerNumero(body.orcamento, 'orcamento');
    if ('error' in orcamento) {
      res.status(400).json({ error: orcamento.error });
      return;
    }
    sets.push('orcamento = @orcamento');
    params.orcamento = orcamento.value;
  }

  if (body.progresso !== undefined) {
    const progresso = lerNumero(body.progresso, 'progresso');
    if (!progresso.ok || progresso.value === null || progresso.value > 100) {
      res.status(400).json({ error: 'O progresso tem de ser um número entre 0 e 100.' });
      return;
    }
    sets.push('progresso = @progresso');
    params.progresso = progresso.value;
  }

  if (
    body.territorio_id !== undefined ||
    body.pais_id !== undefined ||
    body.pais_slug !== undefined ||
    body.pais_iso2 !== undefined
  ) {
    const territorio = lerTerritorio(body);
    if ('error' in territorio) {
      res.status(400).json({ error: territorio.error });
      return;
    }
    sets.push('territorio_id = @territorio_id', 'pais_id = @pais_id');
    params.territorio_id = territorio.id;
    params.pais_id = territorio.pais ? territorio.id : null;
  }

  if (body.estado !== undefined) {
    const estado = clean(body.estado, 20);
    if (!(ESTADOS as readonly string[]).includes(estado)) {
      res.status(400).json({ error: 'Estado inválido.' });
      return;
    }
    if (!moderador && estado !== 'rascunho' && estado !== 'pendente') {
      res.status(403).json({ error: 'Só um moderador ou gestor pode publicar um projeto.' });
      return;
    }
    sets.push('estado = @estado');
    params.estado = estado;
  }

  if (sets.length === 0) {
    res.json({ data: lerProjeto(atual.id) });
    return;
  }

  sets.push("atualizado_em = datetime('now')");
  db.prepare(`update project set ${sets.join(', ')} where id = @id`).run(params);

  res.json({ data: lerProjeto(atual.id) });
});

// ---------- Aprovar / rejeitar (só moderador ou gestor) ----------
const moderar = requireRole('moderador_comunidade', 'gestor');

function mudarEstado(
  req: Request,
  res: Response,
  novo: 'publicado' | 'rejeitado',
  acao: string
) {
  const projeto = db
    .prepare('select id, nome, estado, criador_id from project where id = ?')
    .get(req.params.id) as
    | { id: string; nome: string; estado: string; criador_id: string | null }
    | undefined;

  if (!projeto) {
    res.status(404).json({ error: 'Projeto não encontrado.' });
    return;
  }
  if (projeto.estado !== 'pendente') {
    res.status(409).json({
      error: `O projeto está "${projeto.estado}" e não pode ser ${acao}.`,
    });
    return;
  }

  db.prepare(`update project set estado = ?, atualizado_em = datetime('now') where id = ?`).run(
    novo,
    projeto.id
  );
  notificar(
    projeto.criador_id,
    'projeto',
    novo === 'publicado'
      ? `O teu projeto "${projeto.nome}" foi aprovado`
      : `O teu projeto "${projeto.nome}" foi rejeitado`,
    novo === 'publicado'
      ? 'Já aparece no Impacto Global.'
      : 'Podes rever a proposta e enviar de novo.',
    '/impacto'
  );
  res.json({ data: lerProjeto(projeto.id) });
}

projectsRouter.post('/:id/approve', moderar, (req, res) => {
  mudarEstado(req, res, 'publicado', 'aprovado');
});

projectsRouter.post('/:id/reject', moderar, (req, res) => {
  mudarEstado(req, res, 'rejeitado', 'rejeitado');
});

// ---------- Medições de impacto ----------
projectsRouter.get('/:id/metrics', (req, res) => {
  const user = currentUser(req);
  const projeto = db.prepare('select id, estado, criador_id from project where id = ?').get(req.params.id) as
    | { id: string; estado: string; criador_id: string | null }
    | undefined;

  if (!projeto) {
    res.status(404).json({ error: 'Projeto não encontrado.' });
    return;
  }
  if (projeto.estado !== 'publicado') {
    if (!user) {
      res.status(401).json({ error: 'Precisas de entrar para ver estas medições.' });
      return;
    }
    if (projeto.criador_id !== user.id && !podeModerar(user)) {
      res.status(403).json({ error: 'A tua conta não tem permissão para isto.' });
      return;
    }
  }

  res.json({ data: lerMetricas(projeto.id) });
});

projectsRouter.post('/:id/metrics', requireAuth, (req, res) => {
  const user = utilizador(req);
  const body = (req.body ?? {}) as Record<string, unknown>;
  const projeto = db
    .prepare(
      `select id, estado, criador_id, territorio_id, pais_id
         from project where id = ?`
    )
    .get(req.params.id) as
    | {
        id: string;
        estado: string;
        criador_id: string | null;
        territorio_id: string | null;
        pais_id: string | null;
      }
    | undefined;

  if (!projeto) {
    res.status(404).json({ error: 'Projeto não encontrado.' });
    return;
  }
  if (projeto.criador_id !== user.id && !podeModerar(user)) {
    res.status(403).json({ error: 'Só o criador do projeto ou um moderador pode registar medições.' });
    return;
  }
  if (projeto.estado === 'rejeitado' || projeto.estado === 'arquivado') {
    res.status(409).json({ error: `O projeto está "${projeto.estado}" e não aceita medições.` });
    return;
  }

  const nome = clean(body.nome, 120);
  if (nome.length < 2) {
    res.status(400).json({ error: 'Escreve o nome da medição (ex.: árvores plantadas).' });
    return;
  }

  const valor = lerNumero(body.valor, 'valor');
  if ('error' in valor) {
    res.status(400).json({ error: valor.error });
    return;
  }
  if (valor.value === null) {
    res.status(400).json({ error: 'Indica o valor da medição.' });
    return;
  }

  const unidade = clean(body.unidade, 40) || null;

  const medicaoData = clean(body.medicao_data, 10);
  if (medicaoData && !/^\d{4}-\d{2}-\d{2}$/.test(medicaoData)) {
    res.status(400).json({ error: 'A data da medição tem de estar no formato AAAA-MM-DD.' });
    return;
  }

  let territorioId: string | null = projeto.pais_id ?? projeto.territorio_id;
  if (
    body.territorio_id !== undefined ||
    body.pais_id !== undefined ||
    body.pais_slug !== undefined ||
    body.pais_iso2 !== undefined
  ) {
    const territorio = lerTerritorio(body);
    if ('error' in territorio) {
      res.status(400).json({ error: territorio.error });
      return;
    }
    if (territorio.id) territorioId = territorio.id;
  }

  const id = crypto.randomUUID();
  db.prepare(
    `insert into impact_metric
       (id, projeto_id, territorio_id, nome, valor, unidade, medicao_data)
     values (?, ?, ?, ?, ?, ?, coalesce(?, date('now')))`
  ).run(id, projeto.id, territorioId, nome, valor.value, unidade, medicaoData || null);
  db.prepare("update project set atualizado_em = datetime('now') where id = ?").run(projeto.id);

  const metrica = db.prepare('select * from impact_metric where id = ?').get(id);
  res.status(201).json({ data: metrica });
});

// ---------- Agregado de impacto ----------
export const impactRouter = Router();

impactRouter.get('/', (_req, res) => {
  const one = (sql: string, ...params: unknown[]) =>
    (db.prepare(sql).get(...params) as { n: number }).n;

  const resumo = {
    projetos_publicados: one("select count(*) as n from project where estado = 'publicado'"),
    comunidades_publicadas: one("select count(*) as n from community where estado = 'publicado'"),
    territorios_com_projetos: one(
      `select count(distinct coalesce(pais_id, territorio_id)) as n
         from project
        where estado = 'publicado' and coalesce(pais_id, territorio_id) is not null`
    ),
    medicoes: one(
      `select count(*) as n
         from impact_metric m
         join project p on p.id = m.projeto_id
        where p.estado = 'publicado'`
    ),
    valor_total: one(
      `select coalesce(sum(m.valor), 0) as n
         from impact_metric m
         join project p on p.id = m.projeto_id
        where p.estado = 'publicado'`
    ),
  };

  const comunidadesPorTema = new Map(
    (
      db
        .prepare(
          `select tema, count(*) as n from community
            where estado = 'publicado' group by tema`
        )
        .all() as { tema: string; n: number }[]
    ).map((r) => [r.tema, r.n])
  );
  const projetosPorTema = new Map(
    (
      db
        .prepare(
          `select p.tema,
                  count(distinct p.id) as projetos,
                  count(m.id) as medicoes,
                  coalesce(sum(m.valor), 0) as valor_total
             from project p
             left join impact_metric m on m.projeto_id = p.id
            where p.estado = 'publicado'
            group by p.tema`
        )
        .all() as {
        tema: string;
        projetos: number;
        medicoes: number;
        valor_total: number;
      }[]
    ).map((r) => [r.tema, r])
  );
  const por_tema = TEMAS.map((tema) => {
    const row = projetosPorTema.get(tema);
    return {
      tema,
      projetos: row?.projetos ?? 0,
      comunidades: comunidadesPorTema.get(tema) ?? 0,
      medicoes: row?.medicoes ?? 0,
      valor_total: row?.valor_total ?? 0,
    };
  });

  type TerritorioRow = {
    id: string;
    nome: string;
    slug: string;
    iso2: string | null;
    bandeira_url: string | null;
    regiao: string | null;
    projetos: number;
    comunidades: number;
    medicoes: number;
    valor_total: number;
  };
  const territorios = new Map<string, TerritorioRow>();
  const baseTerritorios = db
    .prepare(
      `select t.id, t.nome, t.slug, t.iso2, t.bandeira_url, t.regiao,
              (select count(*) from project p
                where p.estado = 'publicado'
                  and coalesce(p.pais_id, p.territorio_id) = t.id) as projetos,
              (select count(*) from community c
                where c.estado = 'publicado' and c.pais_id = t.id) as comunidades
         from territory t`
    )
    .all() as Omit<TerritorioRow, 'medicoes' | 'valor_total'>[];
  for (const t of baseTerritorios) {
    if (t.projetos > 0) {
      territorios.set(t.id, { ...t, medicoes: 0, valor_total: 0 });
    }
  }
  const metricasPorTerritorio = db
    .prepare(
      `select t.id, t.nome, t.slug, t.iso2, t.bandeira_url, t.regiao,
              count(m.id) as medicoes,
              coalesce(sum(m.valor), 0) as valor_total
         from impact_metric m
         join project p on p.id = m.projeto_id
         join territory t on t.id = coalesce(m.territorio_id, p.pais_id, p.territorio_id)
        where p.estado = 'publicado'
        group by t.id`
    )
    .all() as (Pick<TerritorioRow, 'id' | 'nome' | 'slug' | 'iso2' | 'bandeira_url' | 'regiao'> & {
    medicoes: number;
    valor_total: number;
  })[];
  for (const m of metricasPorTerritorio) {
    const atual = territorios.get(m.id);
    if (atual) {
      atual.medicoes = m.medicoes;
      atual.valor_total = m.valor_total;
    } else {
      const base = baseTerritorios.find((t) => t.id === m.id);
      territorios.set(m.id, {
        id: m.id,
        nome: m.nome,
        slug: m.slug,
        iso2: m.iso2,
        bandeira_url: m.bandeira_url,
        regiao: m.regiao,
        projetos: base?.projetos ?? 0,
        comunidades: base?.comunidades ?? 0,
        medicoes: m.medicoes,
        valor_total: m.valor_total,
      });
    }
  }
  const por_territorio = [...territorios.values()].sort(
    (a, b) =>
      b.projetos - a.projetos ||
      b.medicoes - a.medicoes ||
      a.nome.localeCompare(b.nome, 'pt')
  );

  const por_unidade = db
    .prepare(
      `select coalesce(nullif(trim(m.unidade), ''), 'sem unidade') as unidade,
              count(*) as medicoes,
              round(sum(m.valor), 2) as total
         from impact_metric m
         join project p on p.id = m.projeto_id
        where p.estado = 'publicado'
        group by 1
        order by total desc`
    )
    .all() as { unidade: string; medicoes: number; total: number }[];

  // Evolução dos últimos 12 meses (medições e projetos publicados).
  const now = new Date();
  const meses: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    meses.push(d.toISOString().slice(0, 7));
  }
  const inicio = `${meses[0]}-01`;
  const metricasMes = new Map(
    (
      db
        .prepare(
          `select substr(m.medicao_data, 1, 7) as mes,
                  count(*) as medicoes,
                  coalesce(sum(m.valor), 0) as valor_total
             from impact_metric m
             join project p on p.id = m.projeto_id
            where p.estado = 'publicado' and m.medicao_data >= ?
            group by 1`
        )
        .all(inicio) as { mes: string; medicoes: number; valor_total: number }[]
    ).map((r) => [r.mes, r] as [string, { mes: string; medicoes: number; valor_total: number }])
  );
  const projetosMes = new Map(
    (
      db
        .prepare(
          `select substr(atualizado_em, 1, 7) as mes, count(*) as projetos
             from project
            where estado = 'publicado' and atualizado_em >= ?
            group by 1`
        )
        .all(inicio) as { mes: string; projetos: number }[]
    ).map((r) => [r.mes, r.projetos] as [string, number])
  );
  // Nota: projetos publicados antes da janela não entram na contagem mensal.
  let acumulado = one(
    `select count(*) as n
       from impact_metric m
       join project p on p.id = m.projeto_id
      where p.estado = 'publicado' and m.medicao_data < ?`,
    inicio
  );
  const evolucao = meses.map((mes) => {
    const m = metricasMes.get(mes);
    const medicoes = m?.medicoes ?? 0;
    acumulado += medicoes;
    return {
      mes,
      medicoes,
      valor_total: m?.valor_total ?? 0,
      projetos: projetosMes.get(mes) ?? 0,
      medicoes_acumuladas: acumulado,
    };
  });

  const projetos_destaque = db
    .prepare(
      `${SELECT_PROJECT}
        where p.estado = 'publicado'
        order by medicoes desc, valor_total desc, p.atualizado_em desc
        limit 4`
    )
    .all();

  res.json({
    data: {
      resumo,
      por_tema,
      por_territorio,
      por_unidade,
      evolucao,
      projetos_destaque,
    },
  });
});
