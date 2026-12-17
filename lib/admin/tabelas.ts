import "server-only";
import { BUCKETS, type Bucket } from "@/lib/storage";
import { semDemonstracao } from "@/lib/admin/demonstracao";

/**
 * Registro das tabelas administraveis.
 *
 * Ele é a fonte unica dos identificadores usados na montagem de SQL. Nome de
 * tabela e de coluna nao podem ser parametrizados por `$1` — entram no texto da
 * consulta —, entao a unica defesa contra injecao é nunca aceitar identificador
 * vindo da URL ou do formulario. Tudo é resolvido contra este registro; o que
 * nao estiver aqui nao existe para o CRUD.
 */

export type Campo = {
  nome: string;
  rotulo: string;
  tipo:
    | "texto"
    | "area"
    | "email"
    | "numero"
    /** Dinheiro. Na tela sai `1.234,56`; no banco entra `1234.56`. */
    | "dinheiro"
    /**
     * Participacao, digitada em **por cento** e guardada em **decimal**.
     *
     * Quem administra pensa e fala "2,6% ao mes"; o calculo e o banco querem
     * `0.026`. Antes a conversao era mental e ficava na `ajuda` do campo — "Em
     * decimal: 0.026 = 2,6% ao mes" —, o que significa que um dia alguem
     * digitaria `2,6` e gravaria 260% ao mes.
     *
     * Agora a divisao por 100 acontece no servidor (`valorDoCampo`), e a tela só
     * mostra o `%`. Nao confundir com `etapas.percentual`, que é `numero` e vive
     * em 0–100 no proprio banco — ali nao ha conversao nenhuma.
     */
    | "percentual"
    | "data"
    | "senha"
    | "escolha"
    | "referencia"
    | "arquivo";
  obrigatorio?: boolean;
  /** Para `escolha`. */
  opcoes?: string[];
  /** Para `referencia`: slug da tabela apontada. */
  aponta?: string;
  /**
   * Para `arquivo`: em que bucket ele vive. Sai daqui, e nunca da requisicao —
   * é o mesmo cuidado dos nomes de tabela e coluna.
   */
  bucket?: Bucket;
  /** Para `arquivo`: o que o seletor de arquivo aceita, ex. "application/pdf". */
  aceita?: string;
  ajuda?: string;
  /**
   * O campo existe no formulario, mas sem nada para preencher: vai como
   * `<input type="hidden">` e o valor chega de outro lugar.
   *
   * O caso é `imagens.nome`, que passou a acompanhar o nome do arquivo enviado.
   * A coluna continua sendo `NOT NULL` no banco e continua obrigatoria aqui —
   * `paresDoFormulario` confere igual —, entao ela **precisa** seguir viajando
   * no formulario. O que sumiu foi a pergunta, e nao o dado.
   *
   * Nao confundir com tirar o campo do registro: sem ele em `campos`, a coluna
   * deixaria de ser escrita e o `insert` bateria no `NOT NULL`.
   */
  oculto?: boolean;
  /**
   * O valor que o campo traz ao **criar**. Na edicao vale o que esta gravado.
   *
   * Existe para o caso em que a resposta é quase sempre a mesma e a tela ja
   * diz qual é: o "Tipo" de quem se cadastra na tela de Investidores. Nao serve
   * para chutar dado de negocio — modalidade e participacao continuam em
   * branco, para ninguem salvar um contrato sem ter pensado nelas.
   */
  padrao?: string;
};

export type Tabela = {
  slug: string;
  rotulo: string;
  /** Nome real no banco. */
  tabela: string;
  /** Coluna usada como legenda quando outra tabela aponta para esta. */
  rotuloRef: string;
  /**
   * Legenda montada, para quando uma coluna só nao identifica a linha — o caso
   * do contrato, que precisa dizer de quem é e de qual obra.
   *
   * Vai **literal** para o texto do SQL, e por isso mora aqui e em lugar
   * nenhum mais: é o mesmo cuidado dos nomes de tabela e de coluna. Nada que
   * venha de requisicao entra nesta string.
   */
  rotuloSql?: string;
  campos: Campo[];
  /**
   * O texto do botao que abre o formulario de criar.
   *
   * Escrito por extenso, e nao derivado do `rotulo`: em portugues o artigo
   * concorda com o substantivo — "Nova imagem", "Novo contrato" —, e nenhuma
   * regra de singular acerta "Etapas da obra" ou o genero de cada palavra.
   * Tabela sem isto cai em "Novo registro".
   */
  rotuloNovo?: string;
  /** Colunas mostradas na listagem. */
  colunas: string[];
  /**
   * Colunas da listagem que **nao existem no banco**: uma expressao SQL por
   * nome.
   *
   * Vai **literal** para o texto da consulta, e por isso mora aqui e em lugar
   * nenhum mais — é a mesma regra do `rotuloSql` acima e dos nomes de tabela:
   * nada que venha de requisicao entra nesta string.
   *
   * Existe por um caso concreto: dizer se um usuario tem senha definida. O que o
   * banco guarda é o hash, que nao é a senha e nao volta a ser — mostrar o valor
   * seria exibir um blob hexadecimal inutil, e ainda por cima entregar material
   * para quebra offline. O que responde a pergunta de quem administra é "tem ou
   * nao tem", e isso é uma expressao, nao uma coluna.
   */
  colunasSql?: Record<string, string>;
  /**
   * Colunas da listagem que sao dinheiro — saem formatadas em reais.
   *
   * A formatacao acontece na tela, e nao no SQL: `to_char` do Postgres depende
   * de `lc_numeric` para saber se o separador de milhar é ponto ou virgula, e
   * o do servidor nao é o do Brasil. O `Intl` do Node ja sabe.
   */
  colunasMoeda?: string[];
  /**
   * Colunas calculadas (`colunasSql`) que devolvem `date`. As que sao campo ja
   * dizem o tipo pelo registro; estas precisam ser declaradas, senao a tela as
   * trataria como carimbo de hora e, no fuso do servidor, mostraria a vespera.
   */
  colunasData?: string[];
  /**
   * A coluna do numero sequencial da linha — o "Nº" ao lado do nome.
   *
   * Sai discreta, em cinza, e **nao** é o link de editar: o link vai para a
   * coluna seguinte, o nome, que é onde se clica.
   */
  numeracao?: string;
  /**
   * Uma condicao fixa que **toda** consulta desta tabela aplica — listagem,
   * edicao e as opcoes de referencia em outras telas.
   *
   * Vai **literal** para o SQL, como `rotuloSql` e `colunasSql`, e por isso
   * mora aqui e em lugar nenhum mais. Nada de requisicao entra nesta string.
   *
   * Existe por um caso concreto: `usuarios` guarda investidores e
   * administradores na mesma tabela, e a tela é dos investidores.
   */
  onde?: string;
  /**
   * Tabela que é registro do que aconteceu, e nao cadastro: a listagem some com
   * o formulario de criar e com o "Editar", e sobra o "Excluir".
   *
   * O caso é `notificacoes`. Criar uma linha ali a mao encheria o sino sem
   * mandar push nenhum — o envio de verdade tem botao proprio na mesma tela.
   */
  semFormulario?: boolean;
  /**
   * Campos de `referencia` que viram filtro no topo da listagem.
   *
   * Sai daqui, e nunca da URL: o nome da coluna entra no texto do SQL, e é o
   * mesmo cuidado dos nomes de tabela. O valor, esse sim, vai parametrizado.
   */
  filtros?: string[];
  /**
   * O `order by` da listagem. Sem ele, `criado_em desc` — o ultimo cadastrado
   * no topo.
   *
   * Vai **literal** para o SQL, como `onde` e `rotuloSql`, e por isso mora aqui
   * e em lugar nenhum mais. Nada de requisicao entra nesta string.
   */
  ordem?: string;
  /**
   * O nome de **um** registro, para os titulos e as perguntas da tela: "Editar
   * contrato", "Excluir esta etapa?", "Imagem excluída.".
   *
   * Por extenso pelo mesmo motivo do `rotuloNovo`: o artigo e a concordancia
   * dependem do genero, e "Editar registro" num formulario de contrato nao diz
   * o que esta sendo editado.
   */
  singular?: string;
  /** `true` quando o singular pede "esta" e "excluída" — etapa, imagem. */
  feminino?: boolean;
  /**
   * O titulo das colunas da listagem que **nao** sao campo do formulario — as
   * calculadas (`colunasSql`) e as de sistema (`criado_em`). As que sao campo
   * usam o `rotulo` dele, e por isso nao se repetem aqui.
   *
   * Antes a listagem mostrava o nome da coluna do banco, em maiusculas:
   * `USUARIO_ID`, `NA_OPERACAO`, `CRIADO_EM`.
   */
  cabecalhos?: Record<string, string>;
  /**
   * O que a celula diz quando a coluna esta vazia. Sem isto, um travessao.
   *
   * Em algumas colunas o vazio tem significado, e o travessao o escondia: o
   * aviso sem investidor foi para **todos**, o aditivo sem taxa **segue a do
   * contrato**, a etapa sem data **ainda esta em andamento**.
   */
  vazios?: Record<string, string>;
  /** Colunas de 0 a 100 desenhadas como barra, e nao como numero solto. */
  progresso?: string[];
  /**
   * Colunas de estado curto, desenhadas como pastilha. `ok` pinta de verde,
   * `alerta` de ambar; o resto sai neutro.
   */
  selos?: Record<string, { ok?: string[]; alerta?: string[] }>;
};

export const TABELAS: Tabela[] = [
  {
    slug: "usuarios",
    /*
     * "Investidores", e nao "Usuarios" — é como se fala deles em todo o resto do
     * produto. A tabela guarda tambem os administradores, que sao poucos e
     * aparecem com o `tipo` na propria listagem; o rotulo segue quem é a
     * maioria e o motivo de a tela existir.
     *
     * O `slug` continua `usuarios`: ele é a URL e o nome real no banco, e mexer
     * nele quebraria link salvo sem ganhar nada.
     */
    rotulo: "Investidores",
    tabela: "usuarios",
    rotuloNovo: "Novo investidor",
    rotuloRef: "nome",
    /*
     * Só investidores. A tabela guarda os administradores tambem, e ate aqui a
     * tela misturava os dois — com a coluna `tipo` servindo de aviso.
     *
     * **Vale para toda consulta**, e nao so para a listagem: o `<select>` de
     * investidor em Contratos e em Notificacoes le da mesma tabela, e um
     * administrador nunca deveria aparecer ali como opcao.
     */
    // E nunca uma conta de demonstracao (`lib/admin/demonstracao.ts`).
    onde: `tipo = 'investidor' and ${semDemonstracao("id")}`,
    // `tipo` saiu: com o filtro acima ela seria a mesma palavra em toda linha.
    colunas: [
      "numero",
      "nome",
      "email",
      "primeiro_contrato",
      "na_operacao",
      "senha_definida",
      "criado_em",
    ],
    colunasMoeda: ["na_operacao"],
    colunasData: ["primeiro_contrato"],
    numeracao: "numero",
    /*
     * Na ordem de entrada: quem fechou contrato primeiro vem primeiro, e o
     * numero ao lado é essa posicao. Quem ainda nao tem contrato fica no fim,
     * na ordem de cadastro.
     *
     * Pelo apelido da coluna calculada (ver `numero` em `colunasSql`), e nao
     * pela regra repetida aqui: assim a ordem da lista e o numero na tela saem
     * da mesma conta e nao tem como divergir.
     */
    ordem: "numero",
    singular: "investidor",
    cabecalhos: {
      numero: "Nº",
      primeiro_contrato: "Contrato desde",
      na_operacao: "Na operação",
      senha_definida: "Acesso",
      criado_em: "Cadastro",
    },
    vazios: { primeiro_contrato: "Sem contrato" },
    // Quem nunca definiu senha nao consegue entrar — é o que a pastilha avisa.
    selos: { senha_definida: { ok: ["definida"], alerta: ["sem senha"] } },
    /*
     * A senha nao tem valor a mostrar: `senha_hash` guarda o resultado de um
     * scrypt, que é de mao unica. O que a listagem responde é se ha senha —
     * quem nunca definiu nao consegue entrar, e ate aqui isso so se descobria
     * tentando.
     */
    colunasSql: {
      /*
       * A posicao do investidor na ordem de entrada: 1, 2, 3…
       *
       * A ordem é a do **primeiro contrato** — a data dele, que é a do aporte de
       * entrada (o banco nao guarda data de assinatura; ver o campo `data` em
       * Contratos). Empate no mesmo dia desempata pelo cadastro da pessoa, e o
       * `id` no fim garante que dois cadastros no mesmo instante nunca troquem
       * de lugar entre uma visita e outra.
       *
       * A conta corre sobre **todos** os investidores, numa subconsulta, e nao
       * com `row_number()` direto na listagem: ali a janela contaria so as
       * linhas daquela consulta, e a edicao — que busca uma linha só — daria
       * "Nº 1" para todo mundo. Assim o numero de cada pessoa é o mesmo na
       * lista, na edicao e na busca.
       *
       * Calculado, e nao gravado: um contrato lancado com data antiga entra no
       * lugar certo da fila e empurra os seguintes, que é o que "ordem de
       * contrato" quer dizer.
       */
      numero: `(
        select fila.posicao
          from (
            select u2.id,
                   row_number() over (
                     order by (select min(c.data) from contratos c
                                where c.usuario_id = u2.id) nulls last,
                              u2.criado_em,
                              u2.id
                   ) as posicao
              from usuarios u2
             where u2.tipo = 'investidor'
               and ${semDemonstracao("u2.id")}
          ) fila
         where fila.id = usuarios.id
      )`,
      // Quando a pessoa entrou: a data do primeiro contrato dela.
      primeiro_contrato: `(select min(c.data) from contratos c
                            where c.usuario_id = usuarios.id)`,
      senha_definida: `case when senha_hash is null or senha_hash = '' then 'sem senha' else 'definida' end`,
      /*
       * Quanto a pessoa tem na operacao: a entrada de cada contrato dela mais
       * todos os aditivos.
       *
       * Duas subconsultas somadas, e nao um `join` com `group by`: o join com
       * contratos ja multiplicaria a linha do usuario, e somar aditivos por cima
       * disso contaria cada aditivo uma vez por contrato. O `coalesce` cobre
       * quem ainda nao aportou — a coluna mostra zero, e nao vazio.
       */
      na_operacao: `(
        coalesce((select sum(c.valor) from contratos c
                   where c.usuario_id = usuarios.id), 0)
        + coalesce((select sum(a.valor) from aditivos a
                     join contratos c on c.id = a.contrato_id
                    where c.usuario_id = usuarios.id), 0)
      )`,
    },
    campos: [
      { nome: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true },
      { nome: "email", rotulo: "E-mail", tipo: "email", obrigatorio: true },
      {
        nome: "tipo",
        rotulo: "Tipo",
        tipo: "escolha",
        obrigatorio: true,
        opcoes: ["investidor", "administrador"],
        // A tela é a de Investidores: perguntar a cada cadastro o que ela ja
        // diz era um clique a mais, e um "—" que impedia salvar.
        padrao: "investidor",
      },
      {
        nome: "senha",
        rotulo: "Senha",
        tipo: "senha",
        ajuda: "Deixe em branco para manter a senha atual.",
      },
    ],
  },
  {
    slug: "empreendimentos",
    rotulo: "Empreendimentos",
    tabela: "empreendimentos",
    rotuloNovo: "Novo empreendimento",
    rotuloRef: "nome",
    colunas: [
      "nome",
      "cidade",
      "uf",
      "status",
      "meta_captacao",
      "previsao_entrega",
    ],
    colunasMoeda: ["meta_captacao"],
    singular: "empreendimento",
    // Sem meta, a obra fica fora do progresso do Dashboard — vale dizer.
    vazios: { meta_captacao: "Sem meta" },
    selos: { status: { ok: ["Entregue"] } },
    campos: [
      { nome: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true },
      {
        /*
         * Quanto se pretende captar. **Dado interno** — ele diz quanto ainda
         * falta levantar, e no portal de quem ja aportou isso nao tem uso e
         * pode ser lido como sinal de risco.
         *
         * O que o mantem interno nao é este comentario: é `COLUNAS_DA_FICHA`,
         * em `lib/portal/dados.ts`, que lista uma a uma as colunas que o
         * investidor recebe. `meta_captacao` nao esta la, e ha uma nota ali
         * explicando que a ausencia é proposital.
         */
        nome: "meta_captacao",
        rotulo: "Meta de captação",
        tipo: "dinheiro",
        ajuda:
          "Quanto se pretende captar nesta obra. Só o /admin vê — nunca aparece para o investidor. Em branco, o painel não mostra progresso.",
      },
      {
        nome: "descricao",
        rotulo: "Chamada",
        tipo: "area",
        ajuda:
          'Uma frase, no topo da tela da obra. Ex.: "O futuro da moradia em Itapema."',
      },
      { nome: "cidade", rotulo: "Cidade", tipo: "texto" },
      {
        nome: "uf",
        rotulo: "Estado",
        tipo: "texto",
        ajuda: "Sigla de duas letras, maiúscula: SC, SP, PR.",
      },
      {
        nome: "status",
        rotulo: "Status",
        tipo: "escolha",
        // A mesma lista do CHECK em `db/empreendimento-ficha.sql`. Mexer aqui
        // sem mexer la faz o banco recusar o registro na hora de salvar.
        opcoes: ["Lançamento", "Em obras", "Em construção", "Entregue"],
        ajuda: "Aparece como selo sobre a foto, na tela do investidor.",
      },
      {
        nome: "previsao_inicio_obras",
        rotulo: "Previsão de início das obras",
        tipo: "data",
      },
      {
        nome: "previsao_entrega",
        rotulo: "Previsão de entrega",
        tipo: "data",
        ajuda: "A entrega das chaves — não é o início das obras.",
      },
    ],
  },
  {
    /*
     * Uma linha aqui é **um contrato**: o vinculo do investidor com a obra, com
     * o valor de entrada, a participacao, o prazo e o instrumento assinado. Os
     * aportes seguintes sao aditivos, na tabela abaixo.
     */
    slug: "contratos",
    rotulo: "Contratos",
    tabela: "contratos",
    // Fora as contas de demonstracao (`lib/admin/demonstracao.ts`).
    onde: semDemonstracao("usuario_id"),
    rotuloNovo: "Novo contrato",
    rotuloRef: "data",
    // A legenda de um contrato precisa dizer de quem é e de qual obra: uma
    // lista de datas soltas nao identifica nada no seletor do aditivo.
    rotuloSql: `(select u.nome from usuarios u where u.id = contratos.usuario_id)
                || ' · ' ||
                (select e.nome from empreendimentos e where e.id = contratos.empreendimento_id)
                || ' · ' || to_char(contratos.data, 'DD/MM/YYYY')`,
    colunas: [
      "usuario_id",
      "empreendimento_id",
      "data",
      "valor",
      "taxa",
      "modalidade",
      "prazo_meses",
    ],
    singular: "contrato",
    // Sem prazo gravado, a conta usa o padrao de 36 meses — ver `PRAZO_PADRAO`
    // em `lib/admin/investidor.ts`.
    vazios: { prazo_meses: "Padrão" },
    // Um investidor tem varios aportes, e a pergunta de sempre é "o que fulano
    // tem". Sem filtro, a lista é a mistura de todo mundo em ordem de aporte.
    filtros: ["usuario_id"],
    /*
     * Na ordem dos aportes, do primeiro ao mais recente — e nao na de cadastro,
     * que mistura contrato antigo lancado hoje com o que entrou ontem. Empate de
     * data desempata pela criacao, a ordem em que foram digitados.
     */
    ordem: "data, criado_em",
    campos: [
      {
        nome: "usuario_id",
        rotulo: "Investidor",
        tipo: "referencia",
        aponta: "usuarios",
        obrigatorio: true,
      },
      {
        nome: "empreendimento_id",
        rotulo: "Empreendimento",
        tipo: "referencia",
        aponta: "empreendimentos",
        obrigatorio: true,
      },
      {
        /*
         * A data do aporte, e nao a da assinatura. É dela que a conta parte: o
         * rendimento comeca no mes em que o dinheiro entra, e o prazo conta dali
         * (ver `fimDoPrazoDe`). Assinatura e aporte costumam cair em dias
         * diferentes, e com o rotulo antigo era a assinatura que se digitava.
         */
        nome: "data",
        rotulo: "Data do aporte",
        tipo: "data",
        obrigatorio: true,
        ajuda: "O dia em que o dinheiro entrou — não o da assinatura.",
      },
      {
        nome: "valor",
        rotulo: "Valor de entrada",
        tipo: "dinheiro",
        obrigatorio: true,
        ajuda: "O aporte que abre o contrato. Os seguintes sao aditivos.",
      },
      {
        nome: "taxa",
        rotulo: "Participação mensal",
        tipo: "percentual",
        obrigatorio: true,
        ajuda:
          "Ao mês. Um aditivo pode trocá-la; enquanto não trocar, vale esta.",
      },
      {
        nome: "modalidade",
        rotulo: "Modalidade",
        tipo: "escolha",
        obrigatorio: true,
        opcoes: ["mensal", "final"],
      },
      /*
       * "Tipo" saiu daqui. Era texto livre que virava a legenda do cartao no
       * historico do investidor, e em tres contratos tinha tres grafias:
       * 'Aporte Inicial', 'Aporte inicial' e 'contrato'. A coluna continua no
       * banco, NOT NULL, com DEFAULT 'Aporte inicial' — ver
       * `db/contrato-tipo-padrao.sql`. O historico segue lendo ela.
       *
       * "Observacao" saiu junto, e essa nao deixou nada para tras: estava vazia
       * em todos os contratos.
       */
      {
        nome: "documento",
        rotulo: "Instrumento assinado",
        tipo: "arquivo",
        bucket: BUCKETS.contratos,
        aceita: "application/pdf",
      },
      {
        nome: "prazo_meses",
        rotulo: "Prazo (meses)",
        // `numero`, e nao `percentual`: sao meses, e 18 é 18.
        tipo: "numero",
        ajuda: "18, 24 ou 36. É ele que decide a faixa no simulador.",
      },
    ],
  },
  {
    /*
     * Cada aporte feito depois do de entrada. Ele entra **dentro** do contrato
     * — nao é um contrato novo —, e por isso o unico vinculo que tem é com ele.
     */
    slug: "aditivos",
    rotulo: "Aditivos",
    tabela: "aditivos",
    onde: semDemonstracao("(select c.usuario_id from contratos c where c.id = contrato_id)"),
    rotuloNovo: "Novo aditivo",
    rotuloRef: "data",
    colunas: ["contrato_id", "data", "valor", "taxa", "observacao"],
    filtros: ["contrato_id"],
    singular: "aditivo",
    // Na mesma ordem dos contratos: os aportes, do primeiro ao mais recente.
    ordem: "data, criado_em",
    vazios: { taxa: "Mesma do contrato" },
    campos: [
      {
        nome: "contrato_id",
        rotulo: "Contrato",
        tipo: "referencia",
        aponta: "contratos",
        obrigatorio: true,
      },
      {
        nome: "data",
        rotulo: "Data do aporte",
        tipo: "data",
        obrigatorio: true,
      },
      { nome: "valor", rotulo: "Valor", tipo: "dinheiro", obrigatorio: true },
      {
        nome: "taxa",
        rotulo: "Nova participação",
        // A mesma grandeza do contrato, e por isso o mesmo tipo: se aqui fosse
        // `numero`, o mesmo campo teria duas regras em duas telas.
        tipo: "percentual",
        ajuda:
          "Em branco = segue a do contrato. Preenchida, passa a valer para o capital inteiro a partir desta data.",
      },
      {
        nome: "documento",
        rotulo: "Aditivo assinado",
        tipo: "arquivo",
        bucket: BUCKETS.contratos,
        aceita: "application/pdf",
      },
      { nome: "observacao", rotulo: "Observação", tipo: "texto" },
    ],
  },
  {
    // Os creditos que caíram na conta — a unica fonte do grafico do portal,
    // que nao recalcula nada. O lancamento do mes é feito no painel do topo
    // desta mesma tela; a tabela é onde se corrige, se apaga e se olha o
    // historico inteiro.
    slug: "recebimentos",
    rotulo: "Recebimentos",
    tabela: "recebimentos",
    onde: semDemonstracao("(select c.usuario_id from contratos c where c.id = contrato_id)"),
    rotuloNovo: "Novo recebimento",
    rotuloRef: "data",
    colunas: ["contrato_id", "data", "valor", "observacao"],
    filtros: ["contrato_id"],
    singular: "recebimento",
    // Extrato: o credito mais recente no topo, como em qualquer conta.
    ordem: "data desc, criado_em desc",
    campos: [
      /*
       * Só o contrato. Investidor e empreendimento saiam daqui como colunas
       * proprias, e o credito podia ficar sem obra — "credito geral" —, o que
       * deixava a tela filtrada por empreendimento sem saber onde encaixa-lo.
       * O contrato responde as duas coisas, e ainda diz a participacao e o
       * prazo que geraram aquele valor.
       */
      {
        nome: "contrato_id",
        rotulo: "Contrato",
        tipo: "referencia",
        aponta: "contratos",
        obrigatorio: true,
      },
      {
        nome: "data",
        rotulo: "Data do crédito",
        tipo: "data",
        obrigatorio: true,
      },
      { nome: "valor", rotulo: "Valor", tipo: "dinheiro", obrigatorio: true },
      {
        nome: "observacao",
        rotulo: "Observação",
        tipo: "texto",
        ajuda:
          "Aparece no toque da barra, no grafico do investidor. Use para o que fugiu da conta do ciclo.",
      },
    ],
  },
  {
    /*
     * O historico do que ja foi enviado — uma linha por aparicao na caixa do
     * sino. Nao se cria linha aqui: quem envia sao os dois campos no topo da
     * tela, "Enviar agora" e "Envio automatico". Um insert cru encheria o sino
     * sem push nenhum, que é a pior das duas metades.
     */
    slug: "notificacoes",
    rotulo: "Notificações",
    tabela: "notificacoes",
    onde: semDemonstracao("usuario_id"),
    rotuloRef: "titulo",
    colunas: ["titulo", "usuario_id", "criado_em"],
    semFormulario: true,
    singular: "notificação",
    feminino: true,
    cabecalhos: { criado_em: "Enviada em" },
    vazios: { usuario_id: "Todos os investidores" },
    campos: [
      {
        nome: "usuario_id",
        rotulo: "Investidor",
        tipo: "referencia",
        aponta: "usuarios",
        ajuda: "Em branco = aviso geral, para todos os investidores.",
      },
      { nome: "titulo", rotulo: "Título", tipo: "texto", obrigatorio: true },
      { nome: "corpo", rotulo: "Texto", tipo: "area" },
      {
        nome: "url",
        rotulo: "Link",
        tipo: "texto",
        ajuda: "Para onde levar ao tocar. Ex.: /galeria",
      },
    ],
  },
  {
    slug: "documentos",
    rotulo: "Documentos",
    tabela: "documentos",
    rotuloNovo: "Novo documento",
    rotuloRef: "nome",
    colunas: ["nome", "empreendimento_id", "criado_em"],
    singular: "documento",
    cabecalhos: { criado_em: "Publicado em" },
    // Com varias obras, a pergunta é "o que ja subiu para esta".
    filtros: ["empreendimento_id"],
    campos: [
      {
        nome: "empreendimento_id",
        rotulo: "Empreendimento",
        tipo: "referencia",
        aponta: "empreendimentos",
        obrigatorio: true,
      },
      { nome: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true },
      {
        nome: "url",
        rotulo: "Arquivo",
        tipo: "arquivo",
        bucket: BUCKETS.documentos,
        obrigatorio: true,
      },
    ],
  },
  {
    slug: "etapas",
    rotulo: "Etapas da obra",
    tabela: "etapas",
    rotuloNovo: "Nova etapa",
    rotuloRef: "nome",
    colunas: ["nome", "empreendimento_id", "percentual", "concluida_em"],
    filtros: ["empreendimento_id"],
    singular: "etapa",
    feminino: true,
    /*
     * A ordem de cadastro, a mesma em que o investidor ve as etapas na tela da
     * obra (ver a nota sobre "Ordem" logo abaixo). Do ultimo para o primeiro,
     * como era, a lista do painel saia de cabeca para baixo em relacao a ela.
     */
    ordem: "criado_em",
    progresso: ["percentual"],
    vazios: { concluida_em: "Em andamento" },
    campos: [
      {
        nome: "empreendimento_id",
        rotulo: "Empreendimento",
        tipo: "referencia",
        aponta: "empreendimentos",
        obrigatorio: true,
      },
      {
        nome: "nome",
        rotulo: "Etapa",
        tipo: "texto",
        obrigatorio: true,
        ajuda: 'Ex.: "Fundação", "Estrutura", "Alvenaria".',
      },
      {
        nome: "percentual",
        rotulo: "Concluído (%)",
        tipo: "numero",
        obrigatorio: true,
        ajuda: "De 0 a 100. Aceita casa decimal: 37,5.",
      },
      /*
       * A "Frente" saiu daqui: os quadros da obra passaram a se dividir por
       * estagio — aprovado ou em aprovacao —, e nao por departamento. A coluna
       * `etapas.grupo` continua no banco, vazia e dormente, para o caso de a
       * divisao por frente voltar.
       */
      {
        nome: "concluida_em",
        rotulo: "Concluída em",
        tipo: "data",
        ajuda: "Deixe vazio enquanto a etapa estiver em andamento.",
      },
      /*
       * A "Ordem" saiu daqui.
       *
       * Era um numero digitado a mao, e sempre o proximo da fila: as catorze
       * etapas cadastradas ate hoje tinham 1 a 14, na mesma sequencia em que
       * foram criadas. Pedir esse numero é pedir que alguem conte de cabeca o
       * que o banco ja sabe — e um dia alguem repete o 7 e duas etapas empatam.
       *
       * A ordem passou a ser a de cadastro (`criado_em`), que reproduz
       * exatamente a ordem que estava gravada. A coluna `etapas.ordem` continua
       * no banco, dormente, como `etapas.grupo`: os valores antigos ficam
       * guardados caso um dia se queira reordenar sem ser pela data.
       *
       * **A consequencia, e é honesto registrar:** etapa nova entra sempre no
       * fim. Uma etapa esquecida que pertence ao comeco da obra nao tem, hoje,
       * como ser puxada para la pela tela.
       */
      /*
       * O papel que sustenta o percentual — laudo, ART, medicao, relatorio.
       *
       * Bucket `docs`, o mesmo dos documentos do empreendimento: etapa pertence
       * a uma obra, e o comprovante dela é da mesma familia dos outros papeis
       * daquela obra. Ficaria errado no `scp`, que é o bucket de contrato — la
       * dentro tudo é documento de investidor.
       *
       * Sem `aceita`, de proposito, e igual ao campo da tabela `documentos`:
       * cai na lista padrao de `lib/upload.ts`, que aceita PDF e tambem foto.
       * Medicao de obra chega dos dois jeitos, e exigir PDF obrigaria quem esta
       * no canteiro a converter a foto antes de anexar.
       */
      {
        nome: "documento",
        rotulo: "Documento da etapa",
        tipo: "arquivo",
        bucket: BUCKETS.documentos,
        ajuda: "Laudo, ART, medição ou relatório. Opcional.",
      },
      { nome: "observacao", rotulo: "Observação", tipo: "area" },
    ],
  },
  {
    slug: "imagens",
    rotulo: "Imagens",
    tabela: "imagens",
    rotuloNovo: "Nova imagem",
    rotuloRef: "nome",
    colunas: ["nome", "empreendimento_id", "local_id", "criado_em"],
    filtros: ["empreendimento_id", "local_id"],
    singular: "imagem",
    feminino: true,
    cabecalhos: { criado_em: "Enviada em" },
    // Foto sem local cai na fila geral da galeria — ver a nota em `local_id`.
    vazios: { local_id: "Fila geral" },
    campos: [
      {
        nome: "empreendimento_id",
        rotulo: "Empreendimento",
        tipo: "referencia",
        aponta: "empreendimentos",
        obrigatorio: true,
      },
      /*
       * O nome da foto **é o nome do arquivo**, e por isso nao se digita.
       *
       * Era um campo de texto obrigatorio logo acima do seletor de arquivo, e
       * cadastrar uma foto era escrever duas vezes a mesma coisa: escolher
       * `fachada-torre-a.png` e inventar um nome para ela. Chegou a ser
       * preenchido automaticamente quando estava vazio, e a pergunta continuava
       * na tela sem ter resposta propria — entao saiu.
       *
       * Continua sendo coluna, obrigatoria, e continua viajando no formulario:
       * `CampoArquivo` escreve nele ao enviar o arquivo. Ver `oculto`.
       */
      { nome: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, oculto: true },
      /*
       * O local é opcional de proposito.
       *
       * Obra sem local nenhum cadastrado continua funcionando como sempre —
       * uma fila unica de fotos —, e obrigar o campo travaria o cadastro de
       * toda imagem ate alguem parar para inventar os lugares. Foto sem local
       * cai em "Todas" na ampliacao, que é onde ela ja estava.
       *
       * A lista mostra os locais de **todas** as obras, com o nome da obra
       * junto (ver `rotuloSql` em `locais`): o formulario nao tem como saber
       * qual empreendimento foi escolhido no campo acima sem virar formulario
       * dependente, e a legenda composta resolve a confusao sem isso.
       */
      {
        nome: "local_id",
        rotulo: "Local",
        tipo: "referencia",
        aponta: "locais",
        ajuda:
          "Onde a foto foi tirada. Deixe vazio para ela ficar só na fila geral.",
      },
      {
        nome: "url",
        rotulo: "Imagem",
        tipo: "arquivo",
        bucket: BUCKETS.imagens,
        aceita: "image/*",
        obrigatorio: true,
      },
    ],
  },
  {
    /*
     * Os locais da obra: "Fachada", "Piscina", "Apartamento modelo".
     *
     * Cadastro pequeno e de vida longa — sao cinco ou seis por obra, escritos
     * uma vez e usados por dezenas de fotos. Tela propria, e nao um campo de
     * texto dentro de Imagens, porque é isso que impede "Fachada" e "fachada"
     * de virarem dois lugares. Ver a nota em `db/imagens-locais.sql`.
     */
    slug: "locais",
    rotulo: "Locais da obra",
    tabela: "locais",
    rotuloNovo: "Novo local",
    rotuloRef: "nome",
    /*
     * A obra entra na legenda porque a lista é global: no seletor de Imagens,
     * "Fachada" sozinha nao diz de qual das obras é, e ha uma "Fachada" em cada
     * uma. Vai literal para o SQL, e a tabela fica sem apelido — é a mesma
     * regra do `rotuloSql` de `contratos`.
     */
    rotuloSql: `locais.nome || ' · ' ||
                (select e.nome from empreendimentos e where e.id = locais.empreendimento_id)`,
    colunas: ["nome", "empreendimento_id", "criado_em"],
    filtros: ["empreendimento_id"],
    singular: "local",
    campos: [
      {
        nome: "empreendimento_id",
        rotulo: "Empreendimento",
        tipo: "referencia",
        aponta: "empreendimentos",
        obrigatorio: true,
      },
      {
        nome: "nome",
        rotulo: "Local",
        tipo: "texto",
        obrigatorio: true,
        ajuda: 'Ex.: "Fachada", "Piscina", "Apartamento modelo".',
      },
      /*
       * Sem "Ordem", pelo mesmo motivo das etapas: os atalhos da galeria saem
       * na ordem em que os locais foram cadastrados, que é a ordem em que
       * alguem os pensou. Numero digitado a mao para dizer "este é o terceiro"
       * é trabalho que a data de criacao ja faz.
       */
    ],
  },
  /*
   * "Videos" saiu do painel e da tela da obra. A tabela `videos` continua no
   * banco, vazia — nunca teve linha —, e o bucket segue declarado em
   * `lib/storage.ts`. Nada foi apagado: o que sumiu foi a porta.
   */
  /*
   * "Inscricoes de push" saiu do painel. A tabela `push_inscricoes` continua
   * viva e é escrita pelo proprio app — quem liga o aviso no sino grava a
   * inscricao do aparelho —, mas ela nao é cadastro: sao endpoint e chaves
   * criptograficas que ninguem digita, edita ou confere a olho.
   */
];

export function acharTabela(slug: string): Tabela | undefined {
  return TABELAS.find((t) => t.slug === slug);
}
