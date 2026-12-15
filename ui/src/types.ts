export type Category = 'top' | 'outer' | 'bottom' | 'dress' | 'shoes' | 'bag' | 'extra' | 'other' | 'set'
export type Slot = Exclude<Category, 'other'> | 'mid' | 'extra2'
export type Source = 'closet' | 'person' | 'staging' | 'shape'
export type Route = 'fitting' | 'board' | 'closet' | 'collection' | 'history' | 'person'
export type Size = 128 | 320 | 640 | 960 | 1600 | 2400
export type Review = 'pass' | 'pending' | 'issue'
export type View = 'front' | 'side' | 'oblique' | 'photo'
export type Role = 'front' | 'side'
export type Stage = Role | 'body'
export type Theme = 'oat' | 'white' | 'mist' | 'rose' | 'ink'
export type CategoryFilter = Category | 'all'
export type FormType = 'flat' | 'person' | 'other'
export type Position = { x: number; y: number; w: number; h: number; angle: number; layer: number }
export type Mark = 'crown' | 'ground' | 'abdomen' | 'hips' | 'thigh'
export type Point = [number, number]
export type Box = [number, number, number, number]
export type RegionName = Exclude<Mark, 'crown' | 'ground'>
export type Region = { a: Point; b: Point; mode: 'skip' | 'loose' | 'clear' }
export type MarkerView = {
  size_px: Point
  crown: Point
  ground: Point
  roll_degrees: number
  rows: Record<RegionName, Region>
}
export type Markers = {
  version: string
  photo_hashes: Record<Role, string>
  height_cm: number
  reviewed: boolean
  reviewer: string
  views: Record<Role, MarkerView>
}
export interface Revision {
  id: string
  revision: number
  created: string
  modified: string
}
export interface PieceFields {
  name: string
  category: Category
  color: string
  tone: string
  tags: string[]
  seasons: string[]
  brand: string
  note: string
  labelSize: string
  purchase: string
  ownership: 'owned' | 'wish' | 'sample'
  sourceType: FormType
  favorite: boolean
  archived: boolean
  original: string
  asset: string
  details: string[]
}
export type Piece = PieceFields & Revision
export type Staged = {
  piece: PieceFields & Partial<Revision>
  duplicate?: string | null
  notice: string
  file?: string
  skip?: boolean
  allowDuplicate?: boolean
}
export type Worn = Position & { slot: Slot; piece: Piece; locked: boolean }
export type Wear = {
  coat: 'original' | 'open' | 'closed'
  tuck: 'original' | 'tucked' | 'loose'
  sleeves: 'original' | 'down' | 'rolled'
}
export interface Look {
  name: string
  note: string
  tags: string[]
  favorite: boolean
  paper: Theme
  items: Worn[]
  wear: Wear
}
export type Saved = Look & Revision
export type Draft = { look: Look; base: Look | null; editing: string | null }
export type Plan = {
  id: string
  lookId: string
  look: Look
  day: string
  kind: 'planned' | 'worn'
  note: string
  created: string
}
export type Photos = Partial<Record<Role, string>>
export interface Intake {
  schema: string
  basic: { gender: string; height_cm: string; weight_kg: string; age_years: string }
  choices: { family?: string; arms?: number; torso?: number; legs?: number; neck?: number }
  measurements: Record<string, string | number | null>
  photos_confirmed: boolean
  step: number
  photo_fit: Markers | null
}
export type Candidate = {
  id: string
  asset: string
  face_box: Box
  faceRect: Box
  faceRatio: number
  face_approved: boolean
  body_approved: boolean
}
export type FaceStage = { asset: string; approved: boolean; body_preserved: boolean }
export type Stages = {
  body: { views: Photos; approved: boolean }
  front: FaceStage | null
  side: FaceStage | null
  requests: Partial<Record<Stage, string>>
}
export type MeasureRow = {
  input_cm: number | null
  model_cm: number
  difference_cm: number | null
  applied: boolean
}
export interface Person {
  id: string
  epoch: string
  alias: string
  revision: number
  status: 'draft' | 'ready'
  basic: {
    gender: string | null
    height_cm: number | null
    weight_kg: number | null
    age_years: number | null
  }
  measurements: Record<
    string,
    { value: number | null; applied_to_model: boolean; model_cm?: number; difference_cm?: number }
  >
  input: Intake
  photos: Photos
  report: {
    applied: boolean
    proposal: Markers | null
    needsReview: boolean
    measurements: Record<string, MeasureRow> | null
    warnings: string[]
  }
  model: boolean
  quick: { asset: string; id: string; approved: boolean } | null
  alignment: Record<string, { positions: Partial<Record<Slot, Position>>; opacity: number }>
  refs: Partial<Record<'face_front' | 'face_side', string>>
  approved: boolean
  bodyReady: boolean
  views: Partial<Record<View, string>>
  selected: string | null
  candidates: (Candidate | null)[]
  request: string | null
  stages: Stages | null
  angle: View
  legacy: JobItem | null
  baseline: string | null
  dirty: boolean
  filename: string
  canSave: boolean
  shortcut: { id: string; filename: string; active: boolean } | null
}
export interface Advice {
  recommended: string
  reason: string
  construction: string
  mode: 'faithful' | 'styling'
  binding: string
}
export interface Config {
  advice?: Advice
  mode: 'faithful' | 'styling'
  source: 'profile' | 'photo'
  angle: View
  scene: string
  pose: string
  mood: string
  prop: string
  place: string
  weather: string
  color: 'preserve' | 'recommend'
  goal: string
  fit: string
  detail: string
  extra: string
  includeFace: boolean
  includeDetails: boolean
}
export interface Handoff {
  ticket: string
  prompt: string
  previous: {
    id: string
    name: string
    created: string
    count: number
    accepted: boolean
    asset?: string
  }[]
  files: { name: string; title: string; asset: string; space: 'closet' | 'person' }[]
  textFiles: string[]
}
export interface JobItem {
  name: string
  category: Category
  note: string
  asset: string
  details: string[]
  slot?: Slot
  color?: string
  sampleId?: string
  pieceId?: string
  revision?: number
  sourceKey?: string
  layout?: Position & { locked: boolean }
}
export interface Result {
  id: string
  asset: string
  at: string
  status: 'pending' | 'issues' | 'accepted'
  favorite: boolean
  note: string
  review: Record<string, Review>
}
export interface Job {
  id: string
  hasFolder: boolean
  advice?: Advice | null
  studio: boolean
  name: string
  created: string
  favorite: boolean
  parent: string | null
  person: string
  personLabel: string
  profileRevision: number | null
  angle: View
  mode: 'faithful' | 'styling' | null
  items: JobItem[]
  settings: Config | null
  files: string[]
  wear: Wear | null
  paper: Theme
  prompt: string
  checks: Record<string, string>
  results: Result[]
  correction: string
}
export interface Choices {
  categories: Record<Category, string>
  slots: Record<Slot, string>
  wear: { [K in keyof Wear]: Record<Wear[K], string> }
  scenes: Record<string, { label: string; pose: string; mood: string; note: string }>
  poses: Record<string, string>
  moods: Record<string, string>
  props: Record<string, string>
  angles: Record<View, string>
  goals: Record<string, string>
  fits: Record<string, string>
}
export type Material = { pieces: Piece[]; looks: Saved[]; plans: Plan[] }
export type ContextData = { person: Person; jobs: Job[]; value?: string }
export type LibraryData = Material & { samples: Piece[]; draft: Draft | null }
export type Initial = ContextData & LibraryData & { choices: Choices; version: string }
export type PersonTab = 'overview' | 'quick' | 'input' | 'refs' | 'calibrate' | 'candidate'
export type Overlay =
  | { kind: 'import'; files?: File[] }
  | { kind: 'assemble'; pieces: Piece[] }
  | { kind: 'piece'; piece: Piece; edit?: boolean }
  | { kind: 'slot'; piece: Piece }
  | { kind: 'save' }
  | { kind: 'data' }
  | { kind: 'suggest'; anchor?: Piece }
  | { kind: 'compare'; refLook?: Look }
  | { kind: 'photoBoard'; reference?: View }
  | { kind: 'schedule'; look: Saved; plan?: Plan; day?: string }
  | { kind: 'export'; look: Look }
  | { kind: 'look'; look: Saved }
  | { kind: 'details'; key: string; space: Source; label: string }
  | { kind: 'handoff'; config?: Config; reference?: View; sceneFirst?: boolean }
  | { kind: 'retry'; job: Job; result?: Result }
  | { kind: 'beforeAfter'; job: Job; result: Result }
  | { kind: 'jobCompare'; job: Job; result: Result }
  | { kind: 'help' }
  | null
