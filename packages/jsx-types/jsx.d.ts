type MaybeSignal<T> = T | (() => T);

type Booleanish = boolean | 'true' | 'false';

type CSSProperties = {
  [K in string]?: MaybeSignal<string | number>;
};

type DOMAttributes<T = Element> = {
  onAbort?: (event: Event) => void;
  onAuxClick?: (event: MouseEvent) => void;
  onBeforeInput?: (event: InputEvent) => void;
  onBlur?: (event: FocusEvent) => void;
  onChange?: (event: Event) => void;
  onClick?: (event: MouseEvent) => void;
  onContextMenu?: (event: MouseEvent) => void;
  onCopy?: (event: ClipboardEvent) => void;
  onCut?: (event: ClipboardEvent) => void;
  onDoubleClick?: (event: MouseEvent) => void;
  onDrag?: (event: DragEvent) => void;
  onDragEnd?: (event: DragEvent) => void;
  onDragEnter?: (event: DragEvent) => void;
  onDragExit?: (event: DragEvent) => void;
  onDragLeave?: (event: DragEvent) => void;
  onDragOver?: (event: DragEvent) => void;
  onDragStart?: (event: DragEvent) => void;
  onDrop?: (event: DragEvent) => void;
  onError?: (event: Event) => void;
  onFocus?: (event: FocusEvent) => void;
  onFocusIn?: (event: FocusEvent) => void;
  onFocusOut?: (event: FocusEvent) => void;
  onInput?: (event: InputEvent) => void;
  onInvalid?: (event: Event) => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  onKeyPress?: (event: KeyboardEvent) => void;
  onKeyUp?: (event: KeyboardEvent) => void;
  onLoad?: (event: Event) => void;
  onMouseDown?: (event: MouseEvent) => void;
  onMouseEnter?: (event: MouseEvent) => void;
  onMouseLeave?: (event: MouseEvent) => void;
  onMouseMove?: (event: MouseEvent) => void;
  onMouseOut?: (event: MouseEvent) => void;
  onMouseOver?: (event: MouseEvent) => void;
  onMouseUp?: (event: MouseEvent) => void;
  onPaste?: (event: ClipboardEvent) => void;
  onReset?: (event: Event) => void;
  onScroll?: (event: UIEvent) => void;
  onSelect?: (event: Event) => void;
  onSubmit?: (event: Event) => void;
  onTouchCancel?: (event: TouchEvent) => void;
  onTouchEnd?: (event: TouchEvent) => void;
  onTouchMove?: (event: TouchEvent) => void;
  onTouchStart?: (event: TouchEvent) => void;
  onTransitionEnd?: (event: TransitionEvent) => void;
  onWheel?: (event: WheelEvent) => void;
  ref?: (el: T) => void;
};

type HTMLAttributes<T = HTMLElement> = DOMAttributes<T> & {
  accesskey?: MaybeSignal<string>;
  autofocus?: MaybeSignal<Booleanish>;
  class?: MaybeSignal<string>;
  className?: MaybeSignal<string>;
  contenteditable?: MaybeSignal<Booleanish>;
  dir?: MaybeSignal<'ltr' | 'rtl' | 'auto'>;
  draggable?: MaybeSignal<Booleanish>;
  hidden?: MaybeSignal<Booleanish>;
  id?: MaybeSignal<string>;
  lang?: MaybeSignal<string>;
  role?: MaybeSignal<string>;
  slot?: MaybeSignal<string>;
  spellcheck?: MaybeSignal<Booleanish>;
  style?: MaybeSignal<string> | CSSProperties;
  tabindex?: MaybeSignal<number | string>;
  title?: MaybeSignal<string>;
  translate?: MaybeSignal<'yes' | 'no'>;
  key?: string | number;
};

type AnchorHTMLAttributes = HTMLAttributes<HTMLAnchorElement> & {
  download?: MaybeSignal<string>;
  href?: MaybeSignal<string>;
  hreflang?: MaybeSignal<string>;
  rel?: MaybeSignal<string>;
  target?: MaybeSignal<string>;
  type?: MaybeSignal<string>;
};

type AudioHTMLAttributes = HTMLAttributes<HTMLAudioElement> & {
  autoplay?: MaybeSignal<Booleanish>;
  controls?: MaybeSignal<Booleanish>;
  loop?: MaybeSignal<Booleanish>;
  muted?: MaybeSignal<Booleanish>;
  preload?: MaybeSignal<string>;
  src?: MaybeSignal<string>;
};

type ButtonHTMLAttributes = HTMLAttributes<HTMLButtonElement> & {
  disabled?: MaybeSignal<Booleanish>;
  form?: MaybeSignal<string>;
  formaction?: MaybeSignal<string>;
  formenctype?: MaybeSignal<string>;
  formmethod?: MaybeSignal<string>;
  formnovalidate?: MaybeSignal<Booleanish>;
  formtarget?: MaybeSignal<string>;
  name?: MaybeSignal<string>;
  type?: MaybeSignal<'submit' | 'reset' | 'button'>;
  value?: MaybeSignal<string>;
};

type FormHTMLAttributes = HTMLAttributes<HTMLFormElement> & {
  acceptCharset?: MaybeSignal<string>;
  action?: MaybeSignal<string>;
  autocomplete?: MaybeSignal<string>;
  encoding?: MaybeSignal<string>;
  enctype?: MaybeSignal<string>;
  method?: MaybeSignal<string>;
  name?: MaybeSignal<string>;
  noValidate?: MaybeSignal<Booleanish>;
  target?: MaybeSignal<string>;
};

type ImgHTMLAttributes = HTMLAttributes<HTMLImageElement> & {
  alt?: MaybeSignal<string>;
  decoding?: MaybeSignal<'async' | 'auto' | 'sync'>;
  height?: MaybeSignal<number | string>;
  loading?: MaybeSignal<'eager' | 'lazy'>;
  sizes?: MaybeSignal<string>;
  src?: MaybeSignal<string>;
  srcset?: MaybeSignal<string>;
  width?: MaybeSignal<number | string>;
};

type InputHTMLAttributes = HTMLAttributes<HTMLInputElement> & {
  accept?: MaybeSignal<string>;
  alt?: MaybeSignal<string>;
  autocomplete?: MaybeSignal<string>;
  checked?: MaybeSignal<Booleanish>;
  disabled?: MaybeSignal<Booleanish>;
  form?: MaybeSignal<string>;
  list?: MaybeSignal<string>;
  max?: MaybeSignal<number | string>;
  maxlength?: MaybeSignal<number>;
  min?: MaybeSignal<number | string>;
  minlength?: MaybeSignal<number>;
  multiple?: MaybeSignal<Booleanish>;
  name?: MaybeSignal<string>;
  pattern?: MaybeSignal<string>;
  placeholder?: MaybeSignal<string>;
  readonly?: MaybeSignal<Booleanish>;
  required?: MaybeSignal<Booleanish>;
  size?: MaybeSignal<number>;
  src?: MaybeSignal<string>;
  step?: MaybeSignal<number | string>;
  type?: MaybeSignal<string>;
  value?: MaybeSignal<string | number | readonly string[]>;
};

type LabelHTMLAttributes = HTMLAttributes<HTMLLabelElement> & {
  for?: MaybeSignal<string>;
  form?: MaybeSignal<string>;
};

type LinkHTMLAttributes = HTMLAttributes<HTMLLinkElement> & {
  as?: MaybeSignal<string>;
  crossorigin?: MaybeSignal<string>;
  href?: MaybeSignal<string>;
  hreflang?: MaybeSignal<string>;
  integrity?: MaybeSignal<string>;
  media?: MaybeSignal<string>;
  rel?: MaybeSignal<string>;
  sizes?: MaybeSignal<string>;
  type?: MaybeSignal<string>;
};

type MetaHTMLAttributes = HTMLAttributes<HTMLMetaElement> & {
  charset?: MaybeSignal<string>;
  content?: MaybeSignal<string>;
  httpequiv?: MaybeSignal<string>;
  name?: MaybeSignal<string>;
};

type OptionHTMLAttributes = HTMLAttributes<HTMLOptionElement> & {
  disabled?: MaybeSignal<Booleanish>;
  label?: MaybeSignal<string>;
  selected?: MaybeSignal<Booleanish>;
  value?: MaybeSignal<string | number>;
};

type SelectHTMLAttributes = HTMLAttributes<HTMLSelectElement> & {
  autocomplete?: MaybeSignal<string>;
  disabled?: MaybeSignal<Booleanish>;
  form?: MaybeSignal<string>;
  multiple?: MaybeSignal<Booleanish>;
  name?: MaybeSignal<string>;
  required?: MaybeSignal<Booleanish>;
  size?: MaybeSignal<number>;
  value?: MaybeSignal<string | number | readonly string[]>;
};

type StyleHTMLAttributes = HTMLAttributes<HTMLStyleElement> & {
  media?: MaybeSignal<string>;
  nonce?: MaybeSignal<string>;
  type?: MaybeSignal<string>;
};

type TextareaHTMLAttributes = HTMLAttributes<HTMLTextAreaElement> & {
  autocomplete?: MaybeSignal<string>;
  cols?: MaybeSignal<number>;
  dirname?: MaybeSignal<string>;
  disabled?: MaybeSignal<Booleanish>;
  form?: MaybeSignal<string>;
  maxlength?: MaybeSignal<number>;
  minlength?: MaybeSignal<number>;
  name?: MaybeSignal<string>;
  placeholder?: MaybeSignal<string>;
  readonly?: MaybeSignal<Booleanish>;
  required?: MaybeSignal<Booleanish>;
  rows?: MaybeSignal<number>;
  value?: MaybeSignal<string>;
  wrap?: MaybeSignal<string>;
};

type VideoHTMLAttributes = HTMLAttributes<HTMLVideoElement> & {
  autoplay?: MaybeSignal<Booleanish>;
  controls?: MaybeSignal<Booleanish>;
  height?: MaybeSignal<number | string>;
  loop?: MaybeSignal<Booleanish>;
  muted?: MaybeSignal<Booleanish>;
  playsinline?: MaybeSignal<Booleanish>;
  poster?: MaybeSignal<string>;
  preload?: MaybeSignal<string>;
  src?: MaybeSignal<string>;
  width?: MaybeSignal<number | string>;
};

type SVGAttributes<T = SVGSVGElement> = DOMAttributes<T> & {
  class?: MaybeSignal<string>;
  className?: MaybeSignal<string>;
  clipPath?: MaybeSignal<string>;
  cx?: MaybeSignal<number | string>;
  cy?: MaybeSignal<number | string>;
  d?: MaybeSignal<string>;
  dx?: MaybeSignal<number | string>;
  dy?: MaybeSignal<number | string>;
  fill?: MaybeSignal<string>;
  fillOpacity?: MaybeSignal<number | string>;
  fontFamily?: MaybeSignal<string>;
  fontSize?: MaybeSignal<number | string>;
  fx?: MaybeSignal<number | string>;
  fy?: MaybeSignal<number | string>;
  gradientTransform?: MaybeSignal<string>;
  gradientUnits?: MaybeSignal<string>;
  height?: MaybeSignal<number | string>;
  href?: MaybeSignal<string>;
  id?: MaybeSignal<string>;
  offset?: MaybeSignal<number | string>;
  opacity?: MaybeSignal<number | string>;
  points?: MaybeSignal<string>;
  preserveAspectRatio?: MaybeSignal<string>;
  r?: MaybeSignal<number | string>;
  rx?: MaybeSignal<number | string>;
  ry?: MaybeSignal<number | string>;
  spreadMethod?: MaybeSignal<string>;
  stopColor?: MaybeSignal<string>;
  stopOpacity?: MaybeSignal<number | string>;
  stroke?: MaybeSignal<string>;
  strokeDasharray?: MaybeSignal<string>;
  strokeLinecap?: MaybeSignal<'butt' | 'round' | 'square' | 'inherit'>;
  strokeOpacity?: MaybeSignal<number | string>;
  strokeWidth?: MaybeSignal<number | string>;
  style?: MaybeSignal<string> | CSSProperties;
  textAnchor?: MaybeSignal<string>;
  transform?: MaybeSignal<string>;
  version?: MaybeSignal<string>;
  viewBox?: MaybeSignal<string>;
  width?: MaybeSignal<number | string>;
  x?: MaybeSignal<number | string>;
  x1?: MaybeSignal<number | string>;
  x2?: MaybeSignal<number | string>;
  xmlns?: MaybeSignal<string>;
  y?: MaybeSignal<number | string>;
  y1?: MaybeSignal<number | string>;
  y2?: MaybeSignal<number | string>;
};

type HTMLElementTagNameMap = {
  a: AnchorHTMLAttributes;
  abbr: HTMLAttributes;
  address: HTMLAttributes;
  article: HTMLAttributes;
  aside: HTMLAttributes;
  audio: AudioHTMLAttributes;
  b: HTMLAttributes;
  blockquote: HTMLAttributes;
  body: HTMLAttributes;
  br: HTMLAttributes;
  button: ButtonHTMLAttributes;
  canvas: HTMLAttributes<HTMLCanvasElement>;
  caption: HTMLAttributes;
  cite: HTMLAttributes;
  code: HTMLAttributes;
  col: HTMLAttributes<HTMLTableColElement>;
  colgroup: HTMLAttributes<HTMLTableColElement>;
  data: HTMLAttributes<HTMLDataElement>;
  datalist: HTMLAttributes<HTMLDataListElement>;
  dd: HTMLAttributes;
  del: HTMLAttributes<HTMLModElement>;
  details: HTMLAttributes<HTMLDetailsElement>;
  dfn: HTMLAttributes;
  dialog: HTMLAttributes<HTMLDialogElement>;
  div: HTMLAttributes;
  dl: HTMLAttributes;
  dt: HTMLAttributes;
  em: HTMLAttributes;
  embed: HTMLAttributes<HTMLEmbedElement>;
  fieldset: HTMLAttributes<HTMLFieldSetElement>;
  figcaption: HTMLAttributes;
  figure: HTMLAttributes;
  footer: HTMLAttributes;
  form: FormHTMLAttributes;
  h1: HTMLAttributes;
  h2: HTMLAttributes;
  h3: HTMLAttributes;
  h4: HTMLAttributes;
  h5: HTMLAttributes;
  h6: HTMLAttributes;
  head: HTMLAttributes;
  header: HTMLAttributes;
  hgroup: HTMLAttributes;
  hr: HTMLAttributes;
  html: HTMLAttributes<HTMLHtmlElement>;
  i: HTMLAttributes;
  iframe: HTMLAttributes<HTMLIFrameElement>;
  img: ImgHTMLAttributes;
  input: InputHTMLAttributes;
  ins: HTMLAttributes<HTMLModElement>;
  kbd: HTMLAttributes;
  label: LabelHTMLAttributes;
  legend: HTMLAttributes<HTMLLegendElement>;
  li: HTMLAttributes<HTMLLIElement>;
  link: LinkHTMLAttributes;
  main: HTMLAttributes;
  map: HTMLAttributes<HTMLMapElement>;
  mark: HTMLAttributes;
  menu: HTMLAttributes;
  meta: MetaHTMLAttributes;
  nav: HTMLAttributes;
  noscript: HTMLAttributes;
  object: HTMLAttributes<HTMLObjectElement>;
  ol: HTMLAttributes<HTMLOListElement>;
  optgroup: HTMLAttributes<HTMLOptGroupElement>;
  option: OptionHTMLAttributes;
  output: HTMLAttributes<HTMLOutputElement>;
  p: HTMLAttributes;
  param: HTMLAttributes<HTMLParamElement>;
  picture: HTMLAttributes;
  pre: HTMLAttributes;
  progress: HTMLAttributes<HTMLProgressElement>;
  q: HTMLAttributes<HTMLQuoteElement>;
  rp: HTMLAttributes;
  rt: HTMLAttributes;
  ruby: HTMLAttributes;
  s: HTMLAttributes;
  samp: HTMLAttributes;
  script: HTMLAttributes<HTMLScriptElement>;
  section: HTMLAttributes;
  select: SelectHTMLAttributes;
  small: HTMLAttributes;
  source: HTMLAttributes<HTMLSourceElement>;
  span: HTMLAttributes;
  strong: HTMLAttributes;
  style: StyleHTMLAttributes;
  sub: HTMLAttributes;
  summary: HTMLAttributes;
  sup: HTMLAttributes;
  table: HTMLAttributes<HTMLTableElement>;
  tbody: HTMLAttributes;
  td: HTMLAttributes<HTMLTableCellElement>;
  template: HTMLAttributes<HTMLTemplateElement>;
  textarea: TextareaHTMLAttributes;
  tfoot: HTMLAttributes;
  th: HTMLAttributes<HTMLTableCellElement>;
  thead: HTMLAttributes;
  time: HTMLAttributes<HTMLTimeElement>;
  title: HTMLAttributes;
  tr: HTMLAttributes;
  track: HTMLAttributes<HTMLTrackElement>;
  u: HTMLAttributes;
  ul: HTMLAttributes;
  video: VideoHTMLAttributes;
  wbr: HTMLAttributes;
};

type SVGElementTagNameMap = {
  svg: SVGAttributes;
  animate: SVGAttributes;
  circle: SVGAttributes;
  clipPath: SVGAttributes;
  defs: SVGAttributes;
  desc: SVGAttributes;
  ellipse: SVGAttributes;
  feBlend: SVGAttributes;
  feColorMatrix: SVGAttributes;
  feComponentTransfer: SVGAttributes;
  feComposite: SVGAttributes;
  feFlood: SVGAttributes;
  feGaussianBlur: SVGAttributes;
  feImage: SVGAttributes;
  feMerge: SVGAttributes;
  feMergeNode: SVGAttributes;
  feOffset: SVGAttributes;
  filter: SVGAttributes;
  foreignObject: SVGAttributes;
  g: SVGAttributes;
  image: SVGAttributes;
  line: SVGAttributes;
  linearGradient: SVGAttributes;
  marker: SVGAttributes;
  mask: SVGAttributes;
  metadata: SVGAttributes;
  path: SVGAttributes;
  pattern: SVGAttributes;
  polygon: SVGAttributes;
  polyline: SVGAttributes;
  radialGradient: SVGAttributes;
  rect: SVGAttributes;
  stop: SVGAttributes;
  switch: SVGAttributes;
  symbol: SVGAttributes;
  text: SVGAttributes;
  textPath: SVGAttributes;
  tspan: SVGAttributes;
  use: SVGAttributes;
  view: SVGAttributes;
};

declare global {
  namespace JSX {
    type Element = Node;
    interface IntrinsicElements extends HTMLElementTagNameMap, SVGElementTagNameMap {
      [elemName: string]: any;
    }
    interface ElementChildrenAttribute {
      children: {};
    }
  }
}

export {};
