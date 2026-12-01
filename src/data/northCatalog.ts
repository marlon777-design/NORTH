export type GarmentCategory = 'Todas' | 'Camisas' | 'Polos' | 'Buzos'
export type GarmentSize = 'S' | 'M' | 'L' | 'XL'

export interface GarmentProduct {
  id: string
  code: string
  name: string
  shortColor: string
  price: number
  category: Exclude<GarmentCategory, 'Todas'>
  model: string
  thumb: string
  accent: string
  logoPlacement: string
  detailNote: string
  sizes: GarmentSize[]
}

export interface CartEntry {
  key: string
  productId: string
  name: string
  shortColor: string
  price: number
  thumb: string
  size: GarmentSize
  quantity: number
}

export const GARMENTS: GarmentProduct[] = [
  {
    id: 'north-01',
    code: 'N—01',
    name: 'Camiseta Essential Carbón',
    shortColor: 'Negro Carbón · Arena',
    price: 68,
    category: 'Camisas',
    model: '/models/north-01.glb',
    thumb: '/thumbs/north-01.jpg',
    accent: '#C9B99B',
    logoPlacement: 'Pecho izquierdo bordado (4.2 cm)',
    detailNote: 'Algodón peinado carbón con cinta interior y costuras Arena.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'north-02',
    code: 'N—02',
    name: 'Camiseta Essential Hueso',
    shortColor: 'Blanco Hueso · Verde Pino',
    price: 68,
    category: 'Camisas',
    model: '/models/north-02.glb',
    thumb: '/thumbs/north-02.jpg',
    accent: '#254035',
    logoPlacement: 'Pecho izquierdo bordado (4.2 cm)',
    detailNote: 'Blanco hueso natural con cinta interna en Verde Pino y costura piedra.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'north-03',
    code: 'N—03',
    name: 'Camiseta Atelier Marino',
    shortColor: 'Azul Marino · Crema',
    price: 72,
    category: 'Camisas',
    model: '/models/north-03.glb',
    thumb: '/thumbs/north-03.jpg',
    accent: '#EDE6D8',
    logoPlacement: 'Centro del pecho (5.0 cm)',
    detailNote: 'Marino profundo con pespuntes en crema y cuello interior en contraste.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'north-04',
    code: 'N—04',
    name: 'Camiseta Jaspe Grafito',
    shortColor: 'Gris Jaspeado · Grafito',
    price: 72,
    category: 'Camisas',
    model: '/models/north-04.glb',
    thumb: '/thumbs/north-04.jpg',
    accent: '#2C3033',
    logoPlacement: 'Espalda alta minimalista (9.2 cm)',
    detailNote: 'Gris jaspeado con cuello y costuras en grafito oscuro.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'north-05',
    code: 'N—05',
    name: 'Camiseta Piedra Tabaco',
    shortColor: 'Beige Piedra · Tabaco',
    price: 74,
    category: 'Camisas',
    model: '/models/north-05.glb',
    thumb: '/thumbs/north-05.jpg',
    accent: '#4A3525',
    logoPlacement: 'Manga izquierda (3.2 cm)',
    detailNote: 'Beige piedra cálido con detalles y logo en café tabaco.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'north-06',
    code: 'N—06',
    name: 'Camiseta Borgoña Noir',
    shortColor: 'Borgoña · Negro Carbón',
    price: 74,
    category: 'Camisas',
    model: '/models/north-06.glb',
    thumb: '/thumbs/north-06.jpg',
    accent: '#4E1E26',
    logoPlacement: 'Etiqueta dobladillo inferior (3.6 cm)',
    detailNote: 'Borgoña profundo con costuras negras y marca inferior en hueso.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'north-07',
    code: 'N—07',
    name: 'Polo Piqué Oliva',
    shortColor: 'Oliva Oscuro · Hueso',
    price: 95,
    category: 'Polos',
    model: '/models/north-07.glb',
    thumb: '/thumbs/north-07.jpg',
    accent: '#323D30',
    logoPlacement: 'Pecho izquierdo bordado (4.0 cm)',
    detailNote: 'Piqué oliva con cuello rib, tapeta y botones en tono hueso.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'north-08',
    code: 'N—08',
    name: 'Polo Piqué Carbón',
    shortColor: 'Negro Carbón · Arena',
    price: 95,
    category: 'Polos',
    model: '/models/north-08.glb',
    thumb: '/thumbs/north-08.jpg',
    accent: '#C9B99B',
    logoPlacement: 'Manga izquierda (3.2 cm)',
    detailNote: 'Negro carbón con cuello rib Arena, botones satinados y costura en contraste.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'north-09',
    code: 'N—09',
    name: 'Polo Atelier Hueso',
    shortColor: 'Blanco Hueso · Marino',
    price: 98,
    category: 'Polos',
    model: '/models/north-09.glb',
    thumb: '/thumbs/north-09.jpg',
    accent: '#1B2838',
    logoPlacement: 'Centrado bajo tapeta (4.4 cm)',
    detailNote: 'Hueso luminoso con cuello azul marino, botones crema y costura marina.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'north-10',
    code: 'N—10',
    name: 'Polo Acero Studio',
    shortColor: 'Azul Acero · Blanco',
    price: 98,
    category: 'Polos',
    model: '/models/north-10.glb',
    thumb: '/thumbs/north-10.jpg',
    accent: '#3C5063',
    logoPlacement: 'Espalda alta minimalista (8.8 cm)',
    detailNote: 'Azul acero con rib cuello en blanco puro y botones nacarados.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'north-11',
    code: 'N—11',
    name: 'Sweatshirt Jaspe',
    shortColor: 'Gris Jaspeado · Grafito',
    price: 128,
    category: 'Buzos',
    model: '/models/north-11.glb',
    thumb: '/thumbs/north-11.jpg',
    accent: '#2A2D30',
    logoPlacement: 'Pecho izquierdo bordado (4.2 cm)',
    detailNote: 'Felpa pesada gris jaspeado con cuello y puños rib en grafito.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'north-12',
    code: 'N—12',
    name: 'Hoodie Carbón Arena',
    shortColor: 'Negro Carbón · Arena',
    price: 145,
    category: 'Buzos',
    model: '/models/north-12.glb',
    thumb: '/thumbs/north-12.jpg',
    accent: '#C9B99B',
    logoPlacement: 'Espalda alta minimalista (10.2 cm)',
    detailNote: 'Frisa carbón con puños, cintura y detalle de capucha en tono Arena.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'north-13',
    code: 'N—13',
    name: 'Hoodie Oliva Hueso',
    shortColor: 'Oliva Oscuro · Hueso',
    price: 145,
    category: 'Buzos',
    model: '/models/north-13.glb',
    thumb: '/thumbs/north-13.jpg',
    accent: '#313C30',
    logoPlacement: 'Manga izquierda (3.4 cm)',
    detailNote: 'Oliva profundo con puños rib y dobladillo inferior en tono hueso.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'north-14',
    code: 'N—14',
    name: 'Puffer Borgoña Noir',
    shortColor: 'Borgoña · Negro Carbón',
    price: 210,
    category: 'Buzos',
    model: '/models/north-14.glb',
    thumb: '/thumbs/north-14.jpg',
    accent: '#4A1C24',
    logoPlacement: 'Etiqueta inferior frontal (3.6 cm)',
    detailNote: 'Acolchado borgoña oscuro con cuello alto y puños en negro carbón.',
    sizes: ['S', 'M', 'L', 'XL'],
  },
]
