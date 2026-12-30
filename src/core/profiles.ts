import { DEFAULT_CATEGORIES, foldLabel } from './categories'
import type { Category, GroupVocabulary, ProfileId } from './types'

export const PROFILE_IDS: ProfileId[] = ['apiario', 'casa', 'obra', 'negocio', 'viagem', 'outro']

export interface Profile {
  id: ProfileId
  name: string
  /** One short line shown under the name in the onboarding picker. */
  summary: string
  group: GroupVocabulary
  categories: Category[]
}

const CASA_CATEGORIES: Category[] = [
  { id: 'casa', name: 'Casa', icon: 'home', tone: 'honey', unit: '', quick: true, quickQuantities: [], example: 'Renda ou condomínio' },
  { id: 'casa-alimentacao', name: 'Alimentação', icon: 'wheat', tone: 'amber', unit: '', quick: true, quickQuantities: [], example: 'Supermercado' },
  { id: 'casa-compras', name: 'Compras', icon: 'boxes', tone: 'sky', unit: 'un', quick: true, quickQuantities: [], example: 'Roupa ou eletrónica' },
  { id: 'casa-transporte', name: 'Transporte', icon: 'truck', tone: 'pine', unit: '', quick: true, quickQuantities: [], example: 'Combustível ou bilhete' },
  { id: 'casa-saude', name: 'Saúde', icon: 'pill', tone: 'berry', unit: 'un', quick: true, quickQuantities: [], example: 'Farmácia ou consulta' },
  { id: 'casa-lazer', name: 'Lazer', icon: 'gift', tone: 'rose', unit: '', quick: true, quickQuantities: [], example: 'Cinema ou jantar' },
  { id: 'casa-contas', name: 'Contas e serviços', icon: 'receipt', tone: 'mint', unit: '', quick: false, quickQuantities: [], example: 'Luz, água ou internet' },
  { id: 'casa-manutencao', name: 'Manutenção', icon: 'package', tone: 'clay', unit: '', quick: false, quickQuantities: [], example: 'Reparação ou mobília' },
  { id: 'casa-educacao', name: 'Educação', icon: 'book', tone: 'olive', unit: '', quick: false, quickQuantities: [], example: 'Livros ou curso' },
  { id: 'casa-animais', name: 'Animais', icon: 'heart', tone: 'stone', unit: '', quick: false, quickQuantities: [], example: 'Ração ou veterinário' },
  { id: 'casa-outros', name: 'Outros', icon: 'tag', tone: 'stone', unit: '', quick: false, quickQuantities: [], example: 'Outras despesas' }
]

const OBRA_CATEGORIES: Category[] = [
  { id: 'obra-materiais', name: 'Materiais', icon: 'package', tone: 'honey', unit: '', quick: true, quickQuantities: [], example: 'Cimento ou tijolo' },
  { id: 'obra-mao-de-obra', name: 'Mão de obra', icon: 'briefcase', tone: 'amber', unit: 'h', quick: true, quickQuantities: [1, 4, 8], example: 'Dias de trabalho' },
  { id: 'obra-ferramentas', name: 'Ferramentas', icon: 'boxes', tone: 'sky', unit: 'un', quick: true, quickQuantities: [], example: 'Berbequim ou serrote' },
  { id: 'obra-licencas', name: 'Licenças e projetos', icon: 'book', tone: 'mint', unit: '', quick: true, quickQuantities: [], example: 'Licença de obra ou arquiteto' },
  { id: 'obra-transporte', name: 'Transporte e entregas', icon: 'truck', tone: 'pine', unit: '', quick: true, quickQuantities: [], example: 'Entulho ou entrega' },
  { id: 'obra-equipamento', name: 'Equipamento', icon: 'container', tone: 'clay', unit: 'un', quick: true, quickQuantities: [], example: 'Betoneira ou andaimes' },
  { id: 'obra-acabamentos', name: 'Acabamentos', icon: 'droplets', tone: 'olive', unit: '', quick: false, quickQuantities: [], example: 'Tinta ou pavimento' },
  { id: 'obra-servicos', name: 'Serviços e taxas', icon: 'receipt', tone: 'rose', unit: '', quick: false, quickQuantities: [], example: 'Taxas municipais' },
  { id: 'obra-outros', name: 'Outros', icon: 'tag', tone: 'stone', unit: '', quick: false, quickQuantities: [], example: 'Outras despesas' }
]

const NEGOCIO_CATEGORIES: Category[] = [
  { id: 'negocio-stock', name: 'Stock', icon: 'boxes', tone: 'honey', unit: 'un', quick: true, quickQuantities: [], example: 'Mercadoria ou matéria-prima' },
  { id: 'negocio-servicos', name: 'Serviços', icon: 'briefcase', tone: 'mint', unit: '', quick: true, quickQuantities: [], example: 'Subcontrato ou ferramenta online' },
  { id: 'negocio-equipamento', name: 'Equipamento', icon: 'package', tone: 'sky', unit: 'un', quick: true, quickQuantities: [], example: 'Computador ou ferramentas' },
  { id: 'negocio-deslocacoes', name: 'Deslocações', icon: 'truck', tone: 'pine', unit: '', quick: true, quickQuantities: [], example: 'Combustível, portagens ou viagem' },
  { id: 'negocio-comunicacoes', name: 'Comunicações', icon: 'tag', tone: 'rose', unit: '', quick: true, quickQuantities: [], example: 'Internet ou telemóvel' },
  { id: 'negocio-impostos', name: 'Impostos e taxas', icon: 'receipt', tone: 'clay', unit: '', quick: true, quickQuantities: [], example: 'IVA ou taxas' },
  { id: 'negocio-marketing', name: 'Marketing', icon: 'gift', tone: 'olive', unit: '', quick: false, quickQuantities: [], example: 'Publicidade ou website' },
  { id: 'negocio-formacao', name: 'Formação', icon: 'book', tone: 'amber', unit: '', quick: false, quickQuantities: [], example: 'Curso ou formação' },
  { id: 'negocio-outros', name: 'Outros', icon: 'tag', tone: 'stone', unit: '', quick: false, quickQuantities: [], example: 'Outras despesas' }
]

const VIAGEM_CATEGORIES: Category[] = [
  { id: 'viagem-alojamento', name: 'Alojamento', icon: 'home', tone: 'honey', unit: '', quick: true, quickQuantities: [], example: 'Hotel ou alojamento' },
  { id: 'viagem-transporte', name: 'Transporte', icon: 'truck', tone: 'pine', unit: '', quick: true, quickQuantities: [], example: 'Voo, comboio ou carro' },
  { id: 'viagem-alimentacao', name: 'Alimentação', icon: 'wheat', tone: 'amber', unit: '', quick: true, quickQuantities: [], example: 'Restaurante ou supermercado' },
  { id: 'viagem-atividades', name: 'Atividades', icon: 'gift', tone: 'rose', unit: '', quick: true, quickQuantities: [], example: 'Museus ou passeios' },
  { id: 'viagem-compras', name: 'Compras', icon: 'boxes', tone: 'sky', unit: 'un', quick: true, quickQuantities: [], example: 'Lembranças ou roupa' },
  { id: 'viagem-seguro', name: 'Seguro e saúde', icon: 'pill', tone: 'berry', unit: '', quick: true, quickQuantities: [], example: 'Seguro de viagem ou farmácia' },
  { id: 'viagem-combustivel', name: 'Combustível e portagens', icon: 'fuel', tone: 'olive', unit: '', quick: false, quickQuantities: [], example: 'Gasóleo ou portagens' },
  { id: 'viagem-taxas', name: 'Taxas e vistos', icon: 'receipt', tone: 'mint', unit: '', quick: false, quickQuantities: [], example: 'Visto ou taxas' },
  { id: 'viagem-outros', name: 'Outros', icon: 'tag', tone: 'stone', unit: '', quick: false, quickQuantities: [], example: 'Outras despesas' }
]

const OUTRO_CATEGORIES: Category[] = [
  { id: 'outro-geral', name: 'Geral', icon: 'tag', tone: 'honey', unit: '', quick: true, quickQuantities: [], example: 'Despesa geral' },
  { id: 'outro-compras', name: 'Compras', icon: 'boxes', tone: 'sky', unit: 'un', quick: true, quickQuantities: [], example: 'Compra ou material' },
  { id: 'outro-servicos', name: 'Serviços', icon: 'receipt', tone: 'mint', unit: '', quick: true, quickQuantities: [], example: 'Serviço ou subscrição' },
  { id: 'outro-transporte', name: 'Transporte', icon: 'truck', tone: 'pine', unit: '', quick: true, quickQuantities: [], example: 'Deslocação ou portagem' },
  { id: 'outro-alimentacao', name: 'Alimentação', icon: 'wheat', tone: 'amber', unit: '', quick: true, quickQuantities: [], example: 'Refeição ou supermercado' },
  { id: 'outro-outros', name: 'Outros', icon: 'tag', tone: 'stone', unit: '', quick: true, quickQuantities: [], example: 'Outra despesa' }
]

export const PROFILES: Record<ProfileId, Profile> = {
  apiario: {
    id: 'apiario',
    name: 'Apiário',
    summary: 'Colmeias e mel',
    group: { singular: 'Apiário', plural: 'Apiários' },
    categories: DEFAULT_CATEGORIES
  },
  casa: {
    id: 'casa',
    name: 'Casa',
    summary: 'O dia a dia',
    group: { singular: 'Divisão', plural: 'Divisões' },
    categories: CASA_CATEGORIES
  },
  obra: {
    id: 'obra',
    name: 'Obra',
    summary: 'Reformas e construção',
    group: { singular: 'Fase', plural: 'Fases' },
    categories: OBRA_CATEGORIES
  },
  negocio: {
    id: 'negocio',
    name: 'Negócio',
    summary: 'Trabalho e despesas',
    group: { singular: 'Cliente', plural: 'Clientes' },
    categories: NEGOCIO_CATEGORIES
  },
  viagem: {
    id: 'viagem',
    name: 'Viagem',
    summary: 'Férias e deslocações',
    group: { singular: 'Etapa', plural: 'Etapas' },
    categories: VIAGEM_CATEGORIES
  },
  outro: {
    id: 'outro',
    name: 'Outro',
    summary: 'À tua maneira',
    group: { singular: 'Projeto', plural: 'Projetos' },
    categories: OUTRO_CATEGORIES
  }
}

export const DEFAULT_GROUP: GroupVocabulary = PROFILES.apiario.group

/** Returns the profile, falling back to Apiário for legacy or unknown ids. */
export function getProfile(id: string | null | undefined): Profile {
  if (id && (PROFILE_IDS as string[]).includes(id)) return PROFILES[id as ProfileId]
  return PROFILES.apiario
}

/** Keeps existing categories untouched and appends the profile's missing ones (matched by name). */
export function mergeProfileCategories(current: Category[], profile: Profile): Category[] {
  const result = [...current]
  const names = new Set(result.map((c) => foldLabel(c.name)))
  const ids = new Set(result.map((c) => c.id))
  for (const category of profile.categories) {
    const key = foldLabel(category.name)
    if (names.has(key)) continue
    const id = ids.has(category.id) ? `${category.id}-${profile.id}` : category.id
    result.push({
      ...category,
      id,
      quickQuantities: [...category.quickQuantities]
    })
    names.add(key)
    ids.add(id)
  }
  return result
}

export type GroupVocabularyResult = { ok: true; group: GroupVocabulary } | { ok: false; error: string }

export function cleanGroupVocabulary(singularRaw: string, pluralRaw: string): GroupVocabularyResult {
  const singular = singularRaw.replace(/\s+/g, ' ').trim()
  const plural = pluralRaw.replace(/\s+/g, ' ').trim()
  if (singular === '' || plural === '') return { ok: false, error: 'Indica o nome no singular e no plural.' }
  if (singular.length > 24 || plural.length > 24) return { ok: false, error: 'Usa nomes com 24 caracteres ou menos.' }
  return { ok: true, group: { singular, plural } }
}
