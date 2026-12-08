export const JOB_CARE_NAME = "Job Care";

export const JOB_CARE_TERMS = {
  newEmployerDatabaseCredits: 15,
  newEmployerJobCredits: 100,
  activeJobSlots: 1,
  jobCreditCost: 0,
  postPaymentJobCreditCost: 1,
  candidateContactCreditCost: 1,
  publicApplicationLimitPerHour: 30,
  annualTermDays: 365,
  creditPack: {
    amountRupees: 9999,
    previousAmountRupees: 15378,
    jobCredits: 22,
    discountPercent: 35,
    monthlyRateRupees: 833,
  },
  unlimitedPlan: {
    amountRupees: 9999,
    previousAmountRupees: 15999,
    databaseCredits: 1000,
    activeJobSlots: 1,
    discountPercent: 37,
  },
} as const;

export const JOB_CATEGORIES = [
  { value: "Telecaller", label: "Telecaller & BPO" },
  { value: "Delivery", label: "Delivery & Logistics" },
  { value: "Sales", label: "Field Sales & Business" },
  { value: "Driver", label: "Driver & Transport" },
  { value: "Warehouse", label: "Warehouse & Operations" },
  { value: "Retail", label: "Retail & Store Counter" },
  { value: "General", label: "Other / General" },
] as const;

export const JOB_TYPES = ["Full Time", "Part Time", "Contract"] as const;

export const APPLICATION_STATUSES = [
  "applied",
  "shortlisted",
  "interviewed",
  "hired",
  "rejected",
] as const;