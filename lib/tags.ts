import type { Deal } from './types.ts'

/** Stable slugs for deals.json and ?etiqueta=. Only labels and synonyms are needed by search. */
export interface Tag { id: string; es: string; en: string; alt?: string[] }

export const TAGS: readonly Tag[] = [
  { id: 'gaming-laptop', es: 'Laptop gamer', en: 'Gaming laptop', alt: ['laptop para juegos'] },
  { id: 'laptop', es: 'Laptop', en: 'Laptop', alt: ['portátil', 'computadora portátil', 'notebook'] },
  { id: 'gaming-monitor', es: 'Monitor gamer', en: 'Gaming monitor' },
  { id: 'monitor', es: 'Monitor', en: 'Monitor', alt: ['pantalla'] },
  { id: 'mini-pc', es: 'Mini PC', en: 'Mini PC' },
  { id: 'gaming-desktop', es: 'PC gamer', en: 'Gaming desktop' },
  { id: 'desktop', es: 'PC de escritorio', en: 'Desktop PC' },
  { id: 'ssd', es: 'SSD', en: 'SSD', alt: ['disco sólido', 'solid state drive'] },
  { id: 'hard-drive', es: 'Disco duro', en: 'Hard drive' },
  { id: 'flash-drive', es: 'Memoria USB', en: 'USB flash drive' },
  { id: 'memory-card', es: 'Tarjeta de memoria', en: 'Memory card' },
  { id: 'ram', es: 'Memoria RAM', en: 'RAM' },
  { id: 'gpu', es: 'Tarjeta gráfica', en: 'Graphics card' },
  { id: 'motherboard', es: 'Placa madre', en: 'Motherboard' },
  { id: 'power-supply', es: 'Fuente de poder', en: 'Power supply' },
  { id: 'router', es: 'Router', en: 'Router' },
  { id: 'nas', es: 'Servidor NAS', en: 'NAS' },
  { id: 'webcam', es: 'Cámara web', en: 'Webcam' },
  { id: 'gaming-mouse', es: 'Mouse gamer', en: 'Gaming mouse' },
  { id: 'mouse', es: 'Mouse', en: 'Mouse', alt: ['ratón'] },
  { id: 'keyboard', es: 'Teclado', en: 'Keyboard' },
  { id: 'dock', es: 'Estación de conexión', en: 'Docking station' },
  { id: 'usb-hub', es: 'Hub USB', en: 'USB hub' },
  { id: 'printer', es: 'Impresora', en: 'Printer' },
  { id: '3d-printer', es: 'Impresora 3D', en: '3D printer' },
  { id: 'filament', es: 'Filamento 3D', en: '3D filament' },
  { id: 'resin', es: 'Resina 3D', en: '3D resin' },
  { id: 'laptop-stand', es: 'Soporte para laptop', en: 'Laptop stand' },
  { id: 'laptop-bag', es: 'Bolsa para laptop', en: 'Laptop bag' },
  { id: 'phone-case', es: 'Funda para celular', en: 'Phone case', alt: ['carcasa', 'cover'] },
  { id: 'phone', es: 'Celular', en: 'Smartphone', alt: ['teléfono', 'móvil', 'phone'] },
  { id: 'tablet', es: 'Tableta', en: 'Tablet', alt: ['tablet'] },
  { id: 'ereader', es: 'Lector de libros electrónicos', en: 'E-reader' },
  { id: 'oled-tv', es: 'Televisor OLED', en: 'OLED TV' },
  { id: 'tv', es: 'Televisor', en: 'TV', alt: ['tele', 'television', 'televisión'] },
  { id: 'projector', es: 'Proyector', en: 'Projector' },
  { id: 'earbuds', es: 'Audífonos de botón', en: 'Earbuds', alt: ['auriculares', 'audífonos', 'in-ear'] },
  { id: 'headphones', es: 'Audífonos de diadema', en: 'Headphones', alt: ['auriculares', 'cascos'] },
  { id: 'headset', es: 'Diadema con micrófono', en: 'Headset' },
  { id: 'speaker', es: 'Bocina', en: 'Speaker', alt: ['altavoz', 'parlante'] },
  { id: 'soundbar', es: 'Barra de sonido', en: 'Soundbar' },
  { id: 'subwoofer', es: 'Subwoofer', en: 'Subwoofer' },
  { id: 'microphone', es: 'Micrófono', en: 'Microphone' },
  { id: 'turntable', es: 'Tornamesa', en: 'Turntable' },
  { id: 'smartwatch', es: 'Reloj inteligente', en: 'Smartwatch' },
  { id: 'smart-ring', es: 'Anillo inteligente', en: 'Smart ring', alt: ['anillo smart'] },
  { id: 'smart-glasses', es: 'Lentes inteligentes', en: 'Smart glasses' },
  { id: 'drone', es: 'Dron', en: 'Drone' },
  { id: 'security-camera', es: 'Cámara de seguridad', en: 'Security camera' },
  { id: 'camera', es: 'Cámara', en: 'Camera' },
  { id: 'doorbell', es: 'Timbre con cámara', en: 'Video doorbell' },
  { id: 'smart-lock', es: 'Cerradura inteligente', en: 'Smart lock' },
  { id: 'smart-plug', es: 'Enchufe inteligente', en: 'Smart plug' },
  { id: 'thermostat', es: 'Termostato', en: 'Thermostat' },
  { id: 'power-station', es: 'Estación de energía portátil', en: 'Power station', alt: ['generador solar', 'solar generator'] },
  { id: 'solar-panel', es: 'Panel solar', en: 'Solar panel' },
  { id: 'power-bank', es: 'Batería portátil', en: 'Power bank' },
  { id: 'charging-station', es: 'Estación de carga', en: 'Charging station' },
  { id: 'charger', es: 'Cargador', en: 'Charger' },
  { id: 'battery', es: 'Batería', en: 'Battery' },
  { id: 'controller', es: 'Control para videojuegos', en: 'Game controller' },
  { id: 'racing-wheel', es: 'Volante para videojuegos', en: 'Racing wheel' },
  { id: 'office', es: 'Microsoft Office', en: 'Microsoft Office' },
  { id: 'pool-robot', es: 'Robot limpiapiscinas', en: 'Pool robot', alt: ['robot para piscina'] },
  { id: 'robot-vacuum', es: 'Robot aspirador', en: 'Robot vacuum', alt: ['aspiradora robot'] },
  { id: 'vacuum', es: 'Aspiradora', en: 'Vacuum cleaner' },
  { id: 'air-purifier', es: 'Purificador de aire', en: 'Air purifier' },
  { id: 'humidifier', es: 'Humidificador', en: 'Humidifier' },
  { id: 'heater', es: 'Calefactor', en: 'Space heater' },
  { id: 'fan', es: 'Ventilador', en: 'Fan' },
  { id: 'lamp', es: 'Lámpara', en: 'Lamp' },
  { id: 'mattress', es: 'Colchón', en: 'Mattress' },
  { id: 'bed-frame', es: 'Base de cama', en: 'Bed frame' },
  { id: 'pillow', es: 'Almohada', en: 'Pillow' },
  { id: 'bedding', es: 'Ropa de cama', en: 'Bedding' },
  { id: 'office-chair', es: 'Silla de oficina', en: 'Office chair' },
  { id: 'desk', es: 'Escritorio', en: 'Desk', alt: ['mesa de trabajo'] },
  { id: 'armchair', es: 'Sillón', en: 'Armchair' },
  { id: 'sofa', es: 'Sofá', en: 'Sofa' },
  { id: 'washer', es: 'Lavadora', en: 'Washing machine' },
  { id: 'dishwasher', es: 'Lavavajillas', en: 'Dishwasher' },
  { id: 'fridge', es: 'Refrigerador', en: 'Refrigerator', alt: ['fridge', 'nevera', 'heladera', 'refrigeradora'] },
  { id: 'air-fryer', es: 'Freidora de aire', en: 'Air fryer', alt: ['airfryer'] },
  { id: 'blender', es: 'Licuadora', en: 'Blender' },
  { id: 'espresso-machine', es: 'Cafetera espresso', en: 'Espresso machine' },
  { id: 'coffee-maker', es: 'Cafetera', en: 'Coffee maker' },
  { id: 'coffee-grinder', es: 'Molino de café', en: 'Coffee grinder' },
  { id: 'rice-cooker', es: 'Arrocera', en: 'Rice cooker' },
  { id: 'pressure-cooker', es: 'Olla de presión', en: 'Pressure cooker' },
  { id: 'stand-mixer', es: 'Batidora de pedestal', en: 'Stand mixer' },
  { id: 'kettle', es: 'Hervidor', en: 'Kettle' },
  { id: 'toaster', es: 'Tostador', en: 'Toaster' },
  { id: 'dutch-oven', es: 'Olla de hierro fundido', en: 'Dutch oven' },
  { id: 'cookware', es: 'Batería de cocina', en: 'Cookware set' },
  { id: 'skillet', es: 'Sartén', en: 'Frying pan' },
  { id: 'knife-set', es: 'Juego de cuchillos', en: 'Knife set' },
  { id: 'grill', es: 'Parrilla', en: 'Grill' },
  { id: 'tumbler', es: 'Vaso térmico', en: 'Insulated tumbler' },
  { id: 'mug', es: 'Taza', en: 'Mug' },
  { id: 'water-bottle', es: 'Botella de agua', en: 'Water bottle' },
  { id: 'drill', es: 'Taladro', en: 'Drill' },
  { id: 'impact-driver', es: 'Atornillador de impacto', en: 'Impact driver' },
  { id: 'wrench', es: 'Llave mecánica', en: 'Wrench' },
  { id: 'saw', es: 'Sierra', en: 'Saw' },
  { id: 'sander', es: 'Lijadora', en: 'Sander' },
  { id: 'workbench', es: 'Banco de trabajo', en: 'Workbench' },
  { id: 'leaf-blower', es: 'Sopladora de hojas', en: 'Leaf blower' },
  { id: 'string-trimmer', es: 'Desbrozadora', en: 'String trimmer' },
  { id: 'lawn-mower', es: 'Cortadora de césped', en: 'Lawn mower' },
  { id: 'pressure-washer', es: 'Hidrolavadora', en: 'Pressure washer' },
  { id: 'bird-feeder', es: 'Comedero para aves', en: 'Bird feeder' },
  { id: 'dash-cam', es: 'Cámara para auto', en: 'Dash cam' },
  { id: 'jump-starter', es: 'Arrancador de batería', en: 'Jump starter' },
  { id: 'tire-inflator', es: 'Inflador de llantas', en: 'Tire inflator' },
  { id: 'bike', es: 'Bicicleta', en: 'Bicycle' },
  { id: 'scooter', es: 'Patín eléctrico', en: 'Electric scooter' },
  { id: 'treadmill', es: 'Caminadora', en: 'Treadmill' },
  { id: 'dumbbells', es: 'Mancuernas', en: 'Dumbbells' },
  { id: 'tent', es: 'Tienda de campaña', en: 'Tent' },
  { id: 'sleeping-bag', es: 'Saco de dormir', en: 'Sleeping bag' },
  { id: 'backpack', es: 'Mochila', en: 'Backpack', alt: ['morral'] },
  { id: 'tote', es: 'Bolsa de mano', en: 'Tote bag' },
  { id: 'suitcase', es: 'Maleta', en: 'Suitcase' },
  { id: 'sneakers', es: 'Tenis', en: 'Sneakers', alt: ['zapatillas', 'calzado deportivo'] },
  { id: 'boots', es: 'Botas', en: 'Boots' },
  { id: 'sandals', es: 'Sandalias', en: 'Sandals' },
  { id: 'jacket', es: 'Chaqueta', en: 'Jacket', alt: ['chamarra', 'campera'] },
  { id: 'sweater', es: 'Suéter', en: 'Sweater' },
  { id: 'hoodie', es: 'Sudadera con capucha', en: 'Hoodie' },
  { id: 'gloves', es: 'Guantes', en: 'Gloves' },
  { id: 'sunglasses', es: 'Lentes de sol', en: 'Sunglasses' },
  { id: 'jeans', es: 'Jeans', en: 'Jeans' },
  { id: 'lego', es: 'LEGO', en: 'LEGO' },
  { id: 'board-game', es: 'Juego de mesa', en: 'Board game' },
  { id: 'hot-wheels', es: 'Hot Wheels', en: 'Hot Wheels' },
  { id: 'puzzle', es: 'Rompecabezas', en: 'Puzzle' },
  { id: 'doll', es: 'Muñeca', en: 'Doll' },
  { id: 'stroller', es: 'Carriola', en: 'Stroller', alt: ['cochecito'] },
  { id: 'car-seat', es: 'Silla de auto para bebé', en: 'Child car seat' },
  { id: 'guitar', es: 'Guitarra', en: 'Guitar' },
  { id: 'piano', es: 'Piano', en: 'Piano' },
  { id: 'scale', es: 'Báscula', en: 'Scale' },
  { id: 'massage-gun', es: 'Pistola de masaje', en: 'Massage gun' },
  { id: 'toothbrush', es: 'Cepillo de dientes', en: 'Toothbrush' },
  { id: 'shaver', es: 'Afeitadora', en: 'Shaver' },
  { id: 'hair-dryer', es: 'Secador de pelo', en: 'Hair dryer' },
]
export const tagById = (id: string): Tag | undefined => TAGS.find(t => t.id === id)

// Keep the matcher separate so a labels-only browser import can drop it.
// Each group lists the aisles in which these words denote actual products.
const rules: [string, [string, RegExp][]][] = [
  ['informatica electronica', [
    ['gaming-laptop', /\b(?:gaming (?:notebook|laptop)|portátil gamer)\b/i],
    ['laptop', /\b(?:laptops?|notebook(?: computer)?|macbook|chromebook|computadora portátil)\b/i],
    ['gaming-monitor', /\b(?:gaming monitor|monitor gamer)\b/i],
    ['monitor', /\b(?:monitors?|proart display)\b/i],
    ['mini-pc', /\b(?:mini (?:pc|desktop)|nucbox)\b/i],
    ['gaming-desktop', /\b(?:gaming (?:desktop|pc))\b/i],
    ['desktop', /\b(?:desktop(?: computer| pc)?|imac|mac studio)\b/i],
    ['ssd', /\b(?:ssds?|solid[- ]state (?:hard )?drives?|nvme)\b/i],
    ['hard-drive', /\b(?:hdds?|hard drives?|hard disks?)\b/i],
    ['flash-drive', /\b(?:flash drives?|thumb drives?)\b/i],
    ['memory-card', /\b(?:micro ?sd(?:xc|hc)?|sd(?:xc|hc)? cards?|memory cards?)\b/i],
    ['ram', /\b(?:(?:ddr[345]|ram) (?:kit|memory)|ram modules?)\b/i],
    ['gpu', /\b(?:graphics cards?|video cards?)\b/i],
    ['motherboard', /\b(?:motherboards?)\b/i],
    ['power-supply', /\b(?:atx power suppl(?:y|ies)|psu)\b/i],
    ['router', /\b(?:routers?|mesh wi-?fi)\b/i],
    ['nas', /\b(?:nas|network attached storage)\b/i],
    ['webcam', /\b(?:webcams?)\b/i],
    ['gaming-mouse', /\b(?:gaming mouse|mouse gamer)\b/i],
    ['mouse', /\b(?:mouse|mice)\b/i],
    ['keyboard', /\b(?:keyboards?)\b/i],
    ['dock', /\b(?:docking station|usb-c dock)\b/i],
    ['usb-hub', /\b(?:usb(?:-c)? hub)\b/i],
    ['printer', /\b(?:(?:laser|inkjet|color|multifunction) printers?)\b/i],
    ['3d-printer', /\b(?:3d printers?|(?:neptune [34]|saturn 4|mars 5|centauri (?:carbon|2)|orangestorm giga).{0,32}bundle)\b/i],
    ['filament', /\b(?:filaments?)\b/i],
    ['resin', /\b(?:(?:abs-like|washable|printer|3d|photopolymer|uv) resin)\b/i],
  ]],
  ['informatica electronica ropa oficina', [
    ['laptop-stand', /\b(?:(?:laptop|macbook|notebook) (?:desk )?stands?|stand for (?:a )?(?:laptop|macbook))\b/i],
    ['laptop-bag', /\b(?:laptop (?:tote |bucket )?(?:bag|case|sleeve)|(?:sleeve|bag|suitcase) for (?:macbook|laptop))\b/i],
  ]],
  ['informatica electronica', [
    ['phone-case', /\b(?:(?:cases?|cover) for (?:the )?(?:apple |samsung )?(?:iphone|galaxy|pixel|phone)|(?:iphone|galaxy|pixel|smartphone|phone)(?: [\w+]+){0,3} (?:case|cover))\b/i],
    ['phone', /\b(?:smartphones?|iphone|(?:unlocked|galaxy|android|nothing) phone|galaxy (?:s|z fold|a)\d{1,2}|pixel \d+)\b/i],
    ['tablet', /\b(?:tablets?|ipad|galaxy tab)\b/i],
    ['ereader', /\b(?:kindle|e-reader)\b/i],
    ['oled-tv', /\b(?:oled\b.{0,40}\b(?:tv|television))\b/i],
    ['tv', /\b(?:tvs?|televisions?)\b/i],
    ['projector', /\b(?:projectors?)\b/i],
    ['earbuds', /\b(?:earbuds?|airpods(?! max)|earphones?|vibe beam|push®? 720 open)\b/i],
    ['headphones', /\b(?:headphones?|airpods max|crusher(?:®)? (?:evo|540|720))\b/i],
    ['headset', /\b(?:headsets?)\b/i],
    ['speaker', /\b(?:speakers?|soundlink)\b/i],
    ['soundbar', /\b(?:sound ?bars?)\b/i],
    ['subwoofer', /\b(?:subwoofers?)\b/i],
    ['microphone', /\b(?:microphones?|røde wireless go)\b/i],
    ['turntable', /\b(?:turntables?|record players?)\b/i],
    ['smartwatch', /\b(?:smart ?watch(?:es)?|apple watch|galaxy watch)\b/i],
    ['smart-ring', /\b(?:smart rings?|oura ring)\b/i],
    ]],
  ['electronica informatica otros', [
    ['smart-glasses', /\b(?:(?:smart|ai|ar) glasses)\b/i],
    ['drone', /\b(?:drones?)\b/i],
  ]],
  ['informatica electronica hogar jardin', [
    ['security-camera', /\b(?:(?:security|surveillance|indoor|outdoor) cameras?|wyze cam)\b/i],
    ['camera', /\b(?:cameras?|wyze cam)\b/i],
    ['doorbell', /\b(?:(?:video|smart|ring|wyze) doorbell)\b/i],
    ['smart-lock', /\b(?:smart locks?)\b/i],
    ['smart-plug', /\b(?:smart plugs?)\b/i],
    ['thermostat', /\b(?:thermostats?)\b/i],
    ['power-station', /\b(?:power stations?|solar generators?|basecharge)\b/i],
    ['solar-panel', /\b(?:solar panels?)\b/i],
    ['power-bank', /\b(?:power banks?|portable chargers?)\b/i],
    ['charging-station', /\b(?:charging stations?)\b/i],
    ['charger', /\b(?:chargers?|power adapters?)\b/i],
    ['battery', /\b(?:(?:lifepo4|lithium|extra|rechargeable) batter(?:y|ies))\b/i],
  ]],
  ['informatica electronica videojuegos', [
    ['controller', /\b(?:(?:game|wireless|xbox|bluetooth|8bitdo) controllers?|gamepads?)\b/i],
    ['racing-wheel', /\b(?:racing wheel|race wheel)\b/i],
  ]],
  ['informatica software otros', [
    ['office', /\b(?:microsoft office|office professional)\b/i],
  ]],
  ['hogar jardin electronica', [
    ['pool-robot', /\b(?:robot(?:ic)? pool cleaner|pool (?:cleaning )?robot|robot pool vacuum)\b/i],
  ]],
  ['hogar electronica', [
    ['robot-vacuum', /\b(?:robot(?:ic)? (?:vacuum|vac)|roomba)\b/i],
    ['vacuum', /\b(?:vacuums?|robot vac|roomba)\b/i],
    ['air-purifier', /\b(?:air purifiers?)\b/i],
    ['humidifier', /\b(?:humidifiers?)\b/i],
    ['heater', /\b(?:(?:space|desk|ceramic|electric) heaters?)\b/i],
    ['fan', /\b(?:(?:ceiling|tower|desk|pedestal) fans?)\b/i],
    ['lamp', /\b(?:lamps?)\b/i],
  ]],
  ['muebles hogar', [
    ['mattress', /\b(?:mattress(?:es)?)\b/i],
    ['bed-frame', /\b(?:bed frames?)\b/i],
    ['pillow', /\b(?:pillows?)\b/i],
    ['bedding', /\b(?:pillow ?cases?|quilts?|duvets?|comforter|sheet set)\b/i],
  ]],
  ['oficina muebles hogar informatica', [
    ['office-chair', /\b(?:(?:office|ergonomic|desk|gaming) chairs?)\b/i],
    ['desk', /\b(?:(?:standing|laptop|computer|gaming|office) desks?)\b/i],
  ]],
  ['muebles hogar juguetes', [
    ['armchair', /\b(?:armchair|recliner)\b/i],
    ['sofa', /\b(?:sofas?|couch|loveseat)\b/i],
  ]],
  ['hogar', [
    ['washer', /\b(?:washing machines?|(?:front[- ]load|top[- ]load|stackable) washer)\b/i],
  ]],
  ['cocina hogar', [
    ['dishwasher', /\b(?:dishwashers?)\b/i],
  ]],
  ['cocina hogar electronica', [
    ['fridge', /\b(?:refrigerators?|fridges?)\b/i],
  ]],
  ['cocina hogar herramientas', [
    ['air-fryer', /\b(?:air ?fryers?)\b/i],
    ['blender', /\b(?:blenders?|ninja professional plus kitchen system)\b/i],
    ['espresso-machine', /\b(?:espresso (?:coffee )?(?:machine|maker))\b/i],
    ['coffee-maker', /\b(?:coffee makers?|drip coffee machine)\b/i],
    ['coffee-grinder', /\b(?:coffee grinders?)\b/i],
    ['rice-cooker', /\b(?:rice cookers?)\b/i],
    ['pressure-cooker', /\b(?:pressure cookers?)\b/i],
    ['stand-mixer', /\b(?:stand mixers?)\b/i],
    ['kettle', /\b(?:kettles?)\b/i],
    ['toaster', /\b(?:toasters?)\b/i],
    ['dutch-oven', /\b(?:dutch ovens?)\b/i],
    ['cookware', /\b(?:cookware (?:& bakeware )?sets?)\b/i],
    ['skillet', /\b(?:skillets?|fry(?:ing ?| ?)pans?)\b/i],
    ['knife-set', /\b(?:knife sets?|set of knives)\b/i],
    ['grill', /\b(?:(?:gas|charcoal|electric|pellet) grills?)\b/i],
    ['tumbler', /\b(?:tumblers?)\b/i],
    ['mug', /\b(?:mugs?)\b/i],
    ['water-bottle', /\b(?:water bottles?)\b/i],
  ]],
  ['herramientas electronica', [
    ['drill', /\b(?:drills?)\b/i],
    ['impact-driver', /\b(?:impact drivers?)\b/i],
    ['wrench', /\b(?:wrench(?:es)?)\b/i],
    ['saw', /\b(?:saws?|chainsaws?)\b/i],
    ['sander', /\b(?:sanders?)\b/i],
    ['workbench', /\b(?:workbench|work table)\b/i],
  ]],
  ['herramientas electronica jardin', [
    ['leaf-blower', /\b(?:leaf blowers?)\b/i],
    ['string-trimmer', /\b(?:string trimmers?)\b/i],
    ['lawn-mower', /\b(?:lawn ?mowers?)\b/i],
    ['pressure-washer', /\b(?:pressure washers?)\b/i],
  ]],
  ['jardin electronica', [
    ['bird-feeder', /\b(?:bird feeders?)\b/i],
  ]],
  ['motor electronica herramientas', [
    ['dash-cam', /\b(?:dash ?cams?)\b/i],
    ['jump-starter', /\b(?:jump starters?)\b/i],
    ['tire-inflator', /\b(?:tire inflators?)\b/i],
  ]],
  ['deporte juguetes electronica', [
    ['bike', /\b(?:bikes?|bicycles?|ebikes?)\b/i],
    ['scooter', /\b(?:electric scooters?|e-scooters?)\b/i],
    ['treadmill', /\b(?:treadmills?|walking pad)\b/i],
    ['dumbbells', /\b(?:dumbbells?)\b/i],
  ]],
  ['deporte jardin', [
    ['tent', /\b(?:tents?)\b/i],
    ['sleeping-bag', /\b(?:sleeping bags?)\b/i],
  ]],
  ['ropa deporte informatica viajes', [
    ['backpack', /\b(?:backpacks?|daypacks?|urban pack)\b/i],
    ['tote', /\b(?:tote(?: bags?)?)\b/i],
    ['suitcase', /\b(?:suitcases?|luggage|trunk set)\b/i],
  ]],
  ['ropa deporte', [
    ['sneakers', /\b(?:sneakers?|trainers|rough runner|(?:running|basketball|skate|nike\b.{0,45}|athletic) shoes)\b/i],
    ['boots', /\b(?:boots?)\b/i],
    ['sandals', /\b(?:sandals?)\b/i],
    ['jacket', /\b(?:jackets?)\b/i],
    ['sweater', /\b(?:sweaters?|pullovers?)\b/i],
    ['hoodie', /\b(?:hoodies?)\b/i],
    ['gloves', /\b(?:gloves?)\b/i],
  ]],
  ['ropa', [
    ['sunglasses', /\b(?:sunglasses)\b/i],
    ['jeans', /\b(?:jeans)\b/i],
  ]],
  ['juguetes ocio', [
    ['lego', /\b(?:lego)\b/i],
  ]],
  ['juguetes ocio otros', [
    ['board-game', /\b(?:(?:board|tabletop) games?)\b/i],
  ]],
  ['juguetes ocio', [
    ['hot-wheels', /\b(?:hot wheels)\b/i],
    ['puzzle', /\b(?:puzzles?)\b/i],
    ['doll', /\b(?:dolls?)\b/i],
  ]],
  ['bebes', [
    ['stroller', /\b(?:strollers?)\b/i],
    ['car-seat', /\b(?:car seats?)\b/i],
  ]],
  ['ocio', [
    ['guitar', /\b(?:guitars?)\b/i],
    ['piano', /\b(?:pianos?)\b/i],
  ]],
  ['electronica salud deporte', [
    ['scale', /\b(?:(?:smart|bathroom|wyze|body fat) scale)\b/i],
  ]],
  ['salud belleza deporte', [
    ['massage-gun', /\b(?:massage guns?)\b/i],
  ]],
  ['belleza salud hogar', [
    ['toothbrush', /\b(?:toothbrush(?:es)?)\b/i],
    ['shaver', /\b(?:shavers?)\b/i],
    ['hair-dryer', /\b(?:hair ?dryers?)\b/i],
  ]],
]

const accessory = /\b(?:replacement|spare parts?|ear[- ]?pads?|ear cushions?|ear ?tips?|headbands?|enclosures?|protectors?|carrying cases?|mounts?|stands?|holders?|cases?|sleeves?|straps?|watch bands?|accessories|brushes|filters?|dust bags?|mop pads?|pickups?|guitar (?:strings?|pedals?|amp)|printer (?:ink|toner)|screen extenders?|keycaps?|mouse ?pads?|bit sets?|drill bits?|blades for|saw blades?|microphone clip|guitar diamond nut|piano bench|bike lock|lamp socket|recommended accessory|battery connection|remote controls?|sizing kits?|compatible with|repair kit|protective cover|cables?|battery pack for|covers?|skins?|adapter for)\b/i
const mainAccessory = new Set(['phone-case', 'laptop-stand', 'laptop-bag', 'filament', 'resin'])
const pc = /\b(?:laptop|desktop|macbook|mini pc|workstations?|barebone|intel|ryzen|gmktec|minisforum|aoostar|ram\s*[+/]|ram,|no ssd)\b/i

export function tagsOf({ title, category }: Pick<Deal, 'title' | 'category' | 'brand'>): string[] {
  if (!category) return []
  const found: string[] = []
  // A device after "for" is usually a compatibility target. Dedicated accessory
  // rules still see it. Ignore the fragment after a publisher's ellipsis.
  const head = title.split(/\.{3}|…|\s+-\s+free gift/i, 1)[0]!
  const product = head.split(/\s+(?:for|with|w\/|compatible with|fits)\s+/i, 1)[0]!
  const addOn = accessory.test(product) || /\b(?:laptop bag|printer filament|laptop tote|printer resin)\b/i.test(product)
  for (const [aisles, entries] of rules) {
    if (!(' ' + aisles + ' ').includes(' ' + category + ' ')) continue
    for (const [id, re] of entries) {
      const special = mainAccessory.has(id)
      if (addOn && !special || !re.test(special ? head : product)) continue
      if (special) return [id]
      if (['ssd', 'ram', 'gpu', 'hard-drive', 'memory-card'].includes(id) && pc.test(head)) continue
      if (id === 'monitor' && /\b(?:heart rate|blood pressure|baby|energy|fitness) monitor/i.test(head)) continue
      if ((id === 'tv' || id === 'oled-tv') && /\b(?:stick|mount|remote|streaming|tv stand|tv box|apple tv)\b/i.test(head)) continue
      if (id === 'tablet' && /cleaner tablets/i.test(head)) continue
      if (id === 'battery' && /\b(?:without|connection|cable|fridge)\b/i.test(head)) continue
      if (id === 'smart-ring' && /christmas tree/i.test(head)) continue
      if (id === 'phone' && /\b(?:charger|charging|adapter|cable|mount|dock|holder|power bank|accessories)\b/i.test(head)) continue
      if (id === 'hard-drive' && found.includes('ssd')) continue
      if (id === 'headphones' && found.includes('earbuds')) continue
      if (id === 'camera' && found.includes('drone')) continue
      if (id === 'projector' && /\bstar projector/i.test(head)) continue
      if (id === 'desktop' && /\b(?:mini desktop|desktop charging|desktop stand|desktop drum)\b/i.test(head)) continue
      if (id === 'motherboard' && /\b\d{3,4}W\b/i.test(head)) continue
      if (id === 'charger' && found.includes('power-bank')) continue
      if (id === 'backpack' && /for imac/i.test(head)) continue
      if (id === 'laptop' && /\b(?:bag|backpack|sleeve|stand|dock|charger|desk|monitor|screen|battery|adapter|cooling pad|journal|charging|power bank)\b/i.test(product)) continue
      found.push(id)
      if (found.length === 4) return found
    }
  }
  return found
}
