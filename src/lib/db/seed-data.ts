export interface SeedStoreDefinition {
  slug: string;
  name: string;
  description: string;
  currency: string;
  locale: string;
  businessHours: string;
  shippingInfo: string;
  paymentInfo: string;
  tonePrompt: string;
  aiProvider: string;
  products: Array<{
    name: string;
    category: string;
    description: string;
    basePriceCents: number;
    variants: Array<{
      sku: string;
      label: string;
      attributes: Record<string, string>;
      priceCents: number;
      stock: number;
    }>;
  }>;
}

export const INITIAL_SEED_STORES: SeedStoreDefinition[] = [
  {
    slug: "calzado-sur",
    name: "Calzado Sur",
    description:
      "Tienda de calzado urbano y de cuero fabricado en Argentina. Talles del 36 al 44 y cuidado del calzado.",
    currency: "ARS",
    locale: "es-AR",
    businessHours:
      "Lunes a viernes de 9:30 a 19:30 hs. Sábados de 10:00 a 14:00 hs.",
    shippingInfo:
      "Envíos a todo el país por correo en 2 a 5 días hábiles. En CABA y GBA entrega en 24 hs. Envío gratis desde $120.000.",
    paymentInfo:
      "10% de descuento por transferencia bancaria, o hasta 3 cuotas sin interés con tarjetas de crédito y débito.",
    tonePrompt:
      "Cercano, claro y práctico. Ayuda a elegir talle y color según stock real y menciona promociones vigentes sin sonar insistente.",
    aiProvider: "auto",
    products: [
      {
        name: "Zapatilla Urbana Andes",
        category: "Zapatillas",
        description:
          "Cuero vacuno suave con suela de goma vulcanizada antideslizante, plantilla acolchada removible.",
        basePriceCents: 9800000,
        variants: [
          {
            sku: "AND-BL-40",
            label: "Blanco · Talle 40",
            attributes: { color: "Blanco", talle: "40" },
            priceCents: 9800000,
            stock: 6,
          },
          {
            sku: "AND-BL-41",
            label: "Blanco · Talle 41",
            attributes: { color: "Blanco", talle: "41" },
            priceCents: 9800000,
            stock: 2,
          },
          {
            sku: "AND-BL-42",
            label: "Blanco · Talle 42",
            attributes: { color: "Blanco", talle: "42" },
            priceCents: 9800000,
            stock: 0,
          },
          {
            sku: "AND-NG-42",
            label: "Negro · Talle 42",
            attributes: { color: "Negro", talle: "42" },
            priceCents: 9800000,
            stock: 5,
          },
        ],
      },
      {
        name: "Bota Chelsea Patagonia",
        category: "Botas",
        description:
          "Botín Chelsea en cuero engrasado resistente a la lluvia leve, elástico lateral reforzado y suela tractor.",
        basePriceCents: 14500000,
        variants: [
          {
            sku: "PAT-CH-39",
            label: "Chocolate · Talle 39",
            attributes: { color: "Chocolate", talle: "39" },
            priceCents: 14500000,
            stock: 3,
          },
          {
            sku: "PAT-CH-41",
            label: "Chocolate · Talle 41",
            attributes: { color: "Chocolate", talle: "41" },
            priceCents: 14500000,
            stock: 2,
          },
          {
            sku: "PAT-NG-40",
            label: "Negro · Talle 40",
            attributes: { color: "Negro", talle: "40" },
            priceCents: 14900000,
            stock: 0,
          },
        ],
      },
      {
        name: "Sandalia Brisa Cuero",
        category: "Sandalias",
        description:
          "Sandalia anatómica con doble hebilla metálica y base de corcho natural forrada en gamuza.",
        basePriceCents: 7200000,
        variants: [
          {
            sku: "BRI-SU-37",
            label: "Suela · Talle 37",
            attributes: { color: "Suela", talle: "37" },
            priceCents: 7200000,
            stock: 8,
          },
          {
            sku: "BRI-SU-38",
            label: "Suela · Talle 38",
            attributes: { color: "Suela", talle: "38" },
            priceCents: 7200000,
            stock: 4,
          },
          {
            sku: "BRI-NG-38",
            label: "Negro · Talle 38",
            attributes: { color: "Negro", talle: "38" },
            priceCents: 7200000,
            stock: 1,
          },
        ],
      },
      {
        name: "Zapatilla Running Pampa",
        category: "Zapatillas",
        description:
          "Malla respirable ultraliviana con entresuela EVA de alto retorno para entrenamiento diario y asfalto.",
        basePriceCents: 11200000,
        variants: [
          {
            sku: "PAM-AZ-41",
            label: "Azul Marino · Talle 41",
            attributes: { color: "Azul Marino", talle: "41" },
            priceCents: 11200000,
            stock: 7,
          },
          {
            sku: "PAM-GR-43",
            label: "Gris Humo · Talle 43",
            attributes: { color: "Gris Humo", talle: "43" },
            priceCents: 11200000,
            stock: 2,
          },
        ],
      },
      {
        name: "Kit Limpieza Gamuza",
        category: "Accesorios",
        description:
          "Cepillo doble cara de crin y goma más spray protector impermeabilizante de 150 ml para cuero y gamuza.",
        basePriceCents: 2450000,
        variants: [
          {
            sku: "KIT-GAM-U",
            label: "Set completo · 150 ml",
            attributes: { presentacion: "Set completo 150 ml" },
            priceCents: 2450000,
            stock: 15,
          },
          {
            sku: "KIT-ESP-U",
            label: "Solo spray protector · 150 ml",
            attributes: { presentacion: "Spray 150 ml" },
            priceCents: 1650000,
            stock: 0,
          },
        ],
      },
    ],
  },
  {
    slug: "cafe-origen",
    name: "Café Origen",
    description:
      "Tostaduría de café de especialidad de origen único y equipamiento pour-over para preparar en casa.",
    currency: "USD",
    locale: "es-ES",
    businessHours:
      "Martes a domingo de 8:30 a 20:00 hs. Tostado semanal los lunes y jueves.",
    shippingInfo:
      "Despacho en 24 horas hábiles. Envío gratuito en pedidos desde 45 USD.",
    paymentInfo:
      "Aceptamos tarjeta de débito, crédito y transferencia bancaria inmediata.",
    tonePrompt:
      "Apasionado por el café pero sin tecnicismos innecesarios. Recomienda molienda según cafetera del cliente y detalla notas de cata.",
    aiProvider: "auto",
    products: [
      {
        name: "Colombia Huila Lavado",
        category: "Granos de Origen",
        description:
          "Altura 1.750 msnm. Notas a panela, mandarina dulce y chocolate con leche. Tueste medio equilibrado.",
        basePriceCents: 1650,
        variants: [
          {
            sku: "COL-250-GR",
            label: "250 g · En grano",
            attributes: { peso: "250 g", molienda: "En grano" },
            priceCents: 1650,
            stock: 14,
          },
          {
            sku: "COL-250-ESP",
            label: "250 g · Molido Espresso",
            attributes: { peso: "250 g", molienda: "Espresso" },
            priceCents: 1650,
            stock: 5,
          },
          {
            sku: "COL-1KG-GR",
            label: "1 kg · En grano",
            attributes: { peso: "1 kg", molienda: "En grano" },
            priceCents: 5400,
            stock: 2,
          },
        ],
      },
      {
        name: "Etiopía Yirgacheffe Natural",
        category: "Granos de Origen",
        description:
          "Proceso natural secado en camas elevadas. Notas florales a jazmín, arándanos y durazno maduro. Ideal para filtrado.",
        basePriceCents: 1900,
        variants: [
          {
            sku: "ETI-250-GR",
            label: "250 g · En grano",
            attributes: { peso: "250 g", molienda: "En grano" },
            priceCents: 1900,
            stock: 6,
          },
          {
            sku: "ETI-250-FIL",
            label: "250 g · Molido Filtro V60",
            attributes: { peso: "250 g", molienda: "Filtro V60" },
            priceCents: 1900,
            stock: 0,
          },
          {
            sku: "ETI-500-GR",
            label: "500 g · En grano",
            attributes: { peso: "500 g", molienda: "En grano" },
            priceCents: 3500,
            stock: 3,
          },
        ],
      },
      {
        name: "Blend Espresso Casa",
        category: "Blends",
        description:
          "Mezcla Brasil Santos y Guatemala Antigua pensada para espresso cremoso y bebidas con leche.",
        basePriceCents: 1500,
        variants: [
          {
            sku: "ESP-250-GR",
            label: "250 g · En grano",
            attributes: { peso: "250 g", molienda: "En grano" },
            priceCents: 1500,
            stock: 12,
          },
          {
            sku: "ESP-250-PR",
            label: "250 g · Molido Prensa Francesa",
            attributes: { peso: "250 g", molienda: "Prensa Francesa" },
            priceCents: 1500,
            stock: 4,
          },
          {
            sku: "ESP-1KG-GR",
            label: "1 kg · En grano",
            attributes: { peso: "1 kg", molienda: "En grano" },
            priceCents: 4900,
            stock: 5,
          },
        ],
      },
      {
        name: "Cafetera V60 Cerámica",
        category: "Equipamiento",
        description:
          "Cono de goteo artesanal tamaño 02 para 1 a 4 tazas con estrías en espiral. Incluye paquete de 40 filtros de papel.",
        basePriceCents: 3200,
        variants: [
          {
            sku: "V60-BL-02",
            label: "Blanco Mate · Tamaño 02",
            attributes: { color: "Blanco Mate", tamaño: "02" },
            priceCents: 3200,
            stock: 4,
          },
          {
            sku: "V60-NG-02",
            label: "Negro Basalto · Tamaño 02",
            attributes: { color: "Negro Basalto", tamaño: "02" },
            priceCents: 3400,
            stock: 0,
          },
        ],
      },
    ],
  },
];
