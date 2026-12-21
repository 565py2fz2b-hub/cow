// Conseils du jour — 20 conseils pratiques rotatifs, un par jour.
// Inspirés des axes du cours « Zootechnie à lait — Conduite
// d'élevage des bovins » (Dr. BELABBES Mohamed, 186 diapositives)
// fourni par l'utilisateur, rédigés en formulations originales et
// alignés sur les seuils déjà utilisés par l'application.
// Le champ `source` cite la diapositive de référence du cours.

export interface Conseil {
  titre: string
  texte: string
  theme: string
  source: string
}

export const CONSEILS: Conseil[] = [
  {
    titre: "L'eau d'abord",
    texte: "Une vache qui boit moins mange moins et produit moins. Eau propre, fraîche et disponible en permanence : comptez environ 3 litres d'eau par litre de lait, en plus de l'entretien.",
    theme: "Eau",
    source: "diapositives 143-145",
  },
  {
    titre: "Tarissement : 8 semaines, pas plus",
    texte: "Un tarissement d'environ 8 semaines relance bien la lactation suivante. Plus court, la relance hormonale souffre ; plus long, ce sont des jours sans production pour rien.",
    theme: "Transition",
    source: "diapositives 114, 119, 162",
  },
  {
    titre: "Note d'état au vêlage",
    texte: "Visez une note d'état corporel autour de 3,5 au vêlage, jamais au-dessus de 4 : une vache trop grasse mange moins après vêlage et risque cétose et foie gras.",
    theme: "BCS",
    source: "diapositives 114, 120-121, 159",
  },
  {
    titre: "Concentrés en douceur",
    texte: "En début de lactation, augmentez les concentrés progressivement, au plus 1 kg supplémentaire par jour, réparti en petits repas : c'est la meilleure prévention de l'acidose.",
    theme: "Alimentation",
    source: "diapositive 126",
  },
  {
    titre: "Le déficit du début de lactation",
    texte: "Les besoins explosent dès la 2e semaine alors que l'appétit suit lentement : un déficit énergétique est inévitable. L'objectif est de le limiter, pas de le supprimer à coups de concentrés.",
    theme: "Transition",
    source: "diapositives 112, 124-125",
  },
  {
    titre: "TB/TP : le thermomètre du rumen",
    texte: "Un rapport TB/TP supérieur à 1,4 en début de lactation signale un risque de cétose ; inférieur à 1,0, pensez acidose et manque de fibres efficaces. Lisez les deux taux ensemble, jamais seuls.",
    theme: "TB/TP",
    source: "diapositives 168-171",
  },
  {
    titre: "Des fibres longues chaque jour",
    texte: "Gardez une part suffisante de fourrages à fibres longues dans la ration : ils font ruminer, produisent la salive tampon et soutiennent le taux butyreux.",
    theme: "Alimentation",
    source: "diapositives 137, 171, 176",
  },
  {
    titre: "Préparer la vache tarie",
    texte: "Dans les 3 dernières semaines avant vêlage, introduisez progressivement les aliments de la ration de lactation : la flore du rumen doit être prête le jour du vêlage, pas après.",
    theme: "Transition",
    source: "diapositives 114, 120, 147",
  },
  {
    titre: "Pas de suralimentation au tarissement",
    texte: "La vache tarie a des besoins modestes : ration à base de fourrages, ensilage limité à la moitié de la matière sèche, et juste ce qu'il faut de concentrés en fin de période.",
    theme: "Transition",
    source: "diapositives 111, 114, 120-121",
  },
  {
    titre: "Minéraux : Ca, P et Na en priorité",
    texte: "Calcium, phosphore et sodium sont les minéraux à surveiller en premier chez la laitière. Autour du vêlage, un déséquilibre minéral prépare la fièvre de lait.",
    theme: "Minéraux",
    source: "diapositives 115, 141",
  },
  {
    titre: "Noter l'état corporel régulièrement",
    texte: "Notez l'état corporel au début et à la fin du tarissement, puis 4 à 5 fois pendant la lactation : c'est un meilleur indicateur que la pesée pour suivre les réserves.",
    theme: "BCS",
    source: "diapositives 130, 149-151",
  },
  {
    titre: "Un pic de lactation se prépare",
    texte: "1 litre gagné au pic de lactation vaut environ 200 litres sur toute la lactation. Les 100 premiers jours font la moitié de la production : soignez-les en priorité.",
    theme: "Production",
    source: "diapositives 112, 124, 163",
  },
  {
    titre: "Ne laissez pas passer une chaleur",
    texte: "Une chaleur manquée sans fécondation vers 80-90 jours après vêlage, c'est un cycle perdu et de l'argent perdu. Surveillez les retours et notez chaque insémination.",
    theme: "Reproduction",
    source: "diapositives 79, 112",
  },
  {
    titre: "La génisse de 6 mois décide",
    texte: "Les 6 premiers mois de la génisse conditionnent son développement mammaire et sa puberté : tout retard de croissance à cet âge se paie plus tard et ne se rattrape pas entièrement.",
    theme: "Génisses",
    source: "diapositives 182, 185",
  },
  {
    titre: "Vêlage de génisse vers 24 mois",
    texte: "Pour un premier vêlage à 24 mois, visez environ 200 kg à 6 mois, 340-360 kg à 12 mois et l'insémination vers 385-420 kg, soit 55-60 % du poids adulte.",
    theme: "Génisses",
    source: "diapositives 180, 183-184",
  },
  {
    titre: "L'air du bâtiment compte",
    texte: "Visez 70 à 80 % d'hygrométrie et un air renouvelé sans courant d'air froid sur les animaux : l'ammoniac et l'humidité préparent les maladies respiratoires.",
    theme: "Bâtiment",
    source: "diapositives 48-51",
  },
  {
    titre: "Un abreuvoir pour 10 vaches",
    texte: "Prévoyez un abreuvoir accessible pour 10 animaux, à 70-80 cm du sol, côté aire bétonnée pour garder la litière propre et l'eau sans souillures.",
    theme: "Bâtiment",
    source: "diapositive 61",
  },
  {
    titre: "L'alimentation, premier poste de coût",
    texte: "L'alimentation représente environ la moitié des charges de l'élevage laitier : maîtriser le coût alimentaire du kilo de lait vaut autant que produire plus de lait.",
    theme: "Économie",
    source: "diapositives 72, 95, 98",
  },
  {
    titre: "Ration calculée, puis ration corrigée",
    texte: "Une ration calculée sur tables reste théorique : confrontez-la à l'état corporel, à la production, aux taux du lait et à la santé, puis ajustez. C'est ce contrôle qui fait la ration pratique.",
    theme: "Alimentation",
    source: "diapositives 133-134, 146",
  },
  {
    titre: "Éviter les changements brutaux",
    texte: "Tout changement brutal de régime est un stress pour le rumen : transitions progressives à chaque changement d'aliment, surtout autour du vêlage, pour éviter acidose et troubles digestifs.",
    theme: "Santé",
    source: "diapositives 84, 128, 177",
  },
]

/**
 * Conseil du jour : rotation quotidienne déterministe.
 * Même conseil toute la journée (date locale), cycle de 20 jours.
 */
export function conseilDuJour(date: Date = new Date()): Conseil {
  const dayNumber = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  )
  const index = ((dayNumber % CONSEILS.length) + CONSEILS.length) % CONSEILS.length
  return CONSEILS[index]
}
