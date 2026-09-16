/**
 * Stateless INRA-style dairy cattle ration calculator.
 *
 * Quantities are expressed in the same units as the supplied inputs.
 * No business rules, validation, or state are kept outside this function.
 */

export interface AnimalRequirements {
  /** Intake capacity. */
  CI: number
  /** Energy requirement in UF. */
  BesUF: number
  /** PDI requirement. */
  BesPDI: number
  /** Absorbable calcium requirement. */
  BesCa_abs: number
  /** Absorbable phosphorus requirement. */
  BesP_abs: number
  /** Interactions/effects. */
  E?: number
}

export interface FeedValues {
  UF: number
  VE: number
  PDIE: number
  PDIN: number
  Ca_abs: number
  P_abs: number
}

export interface RationCalculatorConstants {
  /** Substitution rate. */
  Sg?: number
  /** Maximum absolute Rmic deviation accepted as valid. */
  rumenPDIThreshold?: number
}

export interface RationCalculatorInput {
  requirements: AnimalRequirements
  constants?: RationCalculatorConstants
  forage: FeedValues
  energyConcentrate: FeedValues
  proteinConcentrate: FeedValues
}

export interface RationCalculatorResult {
  /** Forage quantity from the energy/intake system. */
  QIf: number
  /** Energy-concentrate quantity after protein balancing. */
  QIc1: number
  /** Protein-concentrate quantity. */
  QIc2: number
  /** Maintenance energy density: BesUF / CI. */
  DERm: number
  /** Forage energy density: UF_F / VE_F. */
  DEF: number
  /** Total apport of UF. */
  totalApportsUF: number
  /** Total apport of PDIE. */
  totalApportsPDIE: number
  /** Total apport of PDIN. */
  totalApportsPDIN: number
  /** Rumen PDI balance indicator. */
  Rmic: number
  /** Whether Rmic is within the configured absolute threshold. */
  isValidRumen: boolean
  /** Total absorbable phosphorus apport. */
  totalApportsP_abs: number
  /** Total absorbable calcium apport. */
  totalApportsCa_abs: number
  /** Mineral ratio: (BesCa_abs - apport Ca_abs) / (BesP_abs - apport P_abs). */
  Rmineral: number
  /** Mineral supplement Ca/P ratio: 1.6 * Rmineral. */
  mineralSupplementCaPRatio: number
}

/**
 * Calculates forage and concentrate quantities using the requested formulas.
 */
export function calculateRation({
  requirements,
  constants = {},
  forage,
  energyConcentrate,
  proteinConcentrate,
}: RationCalculatorInput): RationCalculatorResult {
  const E = requirements.E ?? 0
  const Sg = constants.Sg ?? 1
  const rumenPDIThreshold = constants.rumenPDIThreshold ?? 0.1

  // Step 1: DERm = BesUF / CI; DEF = UF_F / VE_F.
  const DERm = requirements.BesUF / requirements.CI
  const DEF = forage.UF / forage.VE

  let QIf = 0
  let QIc1 = 0

  if (DEF >= DERm) {
    // Step 2: Forage alone covers energy needs; QIf = BesUF / UF_F and QIc1 = 0.
    QIf = requirements.BesUF / forage.UF
    QIc1 = 0
  } else {
    // Step 2: QIc1 = ((BesUF + E) - (CI * DEF)) / (UF_C1 - (Sg * VE_C1 * DEF)).
    QIc1 =
      ((requirements.BesUF + E) - requirements.CI * DEF)
      / (energyConcentrate.UF - Sg * energyConcentrate.VE * DEF)

    // Step 2: QIf = (CI - (QIc1 * Sg * VE_C1)) / VE_F.
    QIf =
      (requirements.CI - QIc1 * Sg * energyConcentrate.VE) / forage.VE
  }

  // Step 2: Prevent negative quantities from edge-case mathematical imbalance.
  QIc1 = Math.max(0, QIc1)
  QIf = Math.max(0, QIf)

  // Step 3: Initial Apports PDIE = (QIf * forage.PDIE) + (QIc1 * energyConcentrate.PDIE).
  const initialApportsPDIE =
    QIf * forage.PDIE + QIc1 * energyConcentrate.PDIE

  let QIc2 = 0
  if (initialApportsPDIE < requirements.BesPDI) {
    if (QIc1 === 0) {
      // Step 3: INRA rule when QIc1 = 0: QIc2 = (BesPDI - Initial Apports PDIE) / (PDIE_C2 - (Sg * PDIE_F)).
      QIc2 =
        (requirements.BesPDI - initialApportsPDIE)
        / (proteinConcentrate.PDIE - Sg * forage.PDIE)

      // Step 3: Reduce QIf for substitution: 1 kg of C2 replaces Sg kg of forage.
      QIf = Math.max(0, QIf - QIc2 * Sg)
    } else {
      // Step 3: INRA rule when QIc1 != 0: QIc2 = (BesPDI - Initial Apports PDIE) / (PDIE_C2 - PDIE_C1).
      QIc2 =
        (requirements.BesPDI - initialApportsPDIE)
        / (proteinConcentrate.PDIE - energyConcentrate.PDIE)

      // Step 3: Prevent negative values if QIc2 > QIc1.
      QIc1 = Math.max(0, QIc1 - QIc2)
    }
  }

  // Step 4: Total Apports UF, PDIE, and PDIN.
  const totalApportsUF =
    QIf * forage.UF
    + QIc1 * energyConcentrate.UF
    + QIc2 * proteinConcentrate.UF
  const totalApportsPDIE =
    QIf * forage.PDIE
    + QIc1 * energyConcentrate.PDIE
    + QIc2 * proteinConcentrate.PDIE
  const totalApportsPDIN =
    QIf * forage.PDIN
    + QIc1 * energyConcentrate.PDIN
    + QIc2 * proteinConcentrate.PDIN

  // Step 4: Rmic = (Total Apports PDIN - Total Apports PDIE) / Total Apports UF.
  const Rmic =
    (totalApportsPDIN - totalApportsPDIE) / totalApportsUF
  const isValidRumen =
    Number.isFinite(Rmic) && Math.abs(Rmic) <= rumenPDIThreshold

  // Step 5: Total Apports P_abs and Ca_abs.
  const totalApportsP_abs =
    QIf * forage.P_abs
    + QIc1 * energyConcentrate.P_abs
    + QIc2 * proteinConcentrate.P_abs
  const totalApportsCa_abs =
    QIf * forage.Ca_abs
    + QIc1 * energyConcentrate.Ca_abs
    + QIc2 * proteinConcentrate.Ca_abs

  // Step 5: Rmineral = (BesCa_abs - Total Apports Ca_abs) / (BesP_abs - Total Apports P_abs).
  const Rmineral =
    (requirements.BesCa_abs - totalApportsCa_abs)
    / (requirements.BesP_abs - totalApportsP_abs)

  // Step 5: Mineral Supplement Ca/P ratio = 1.6 * Rmineral.
  const mineralSupplementCaPRatio = 1.6 * Rmineral

  return {
    QIf,
    QIc1,
    QIc2,
    DERm,
    DEF,
    totalApportsUF,
    totalApportsPDIE,
    totalApportsPDIN,
    Rmic,
    isValidRumen,
    totalApportsP_abs,
    totalApportsCa_abs,
    Rmineral,
    mineralSupplementCaPRatio,
  }
}

export default calculateRation

// Note: No input clamping is applied; all quantities follow the supplied formulas exactly.
// The caller may inspect non-finite values when a denominator in the specified equations is zero.
