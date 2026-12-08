import { describe, expect, it } from "vitest";

import { JOB_CARE_TERMS } from "@/lib/jobcare-constants";

describe("Job Care commercial terms", () => {
  it("starts new employer accounts with 15 database credits and one active slot", () => {
    expect(JOB_CARE_TERMS.newEmployerDatabaseCredits).toBe(15);
    expect(JOB_CARE_TERMS.activeJobSlots).toBe(1);
  });

  it("grants 100 job-posting credits once to each new account", () => {
    expect(JOB_CARE_TERMS.newEmployerJobCredits).toBe(100);
  });

  it("allows free job activation until payment setup, then restores the one-credit cost", () => {
    expect(JOB_CARE_TERMS.jobCreditCost).toBe(0);
    expect(JOB_CARE_TERMS.postPaymentJobCreditCost).toBe(1);
  });

  it("uses one database credit to reveal a candidate contact", () => {
    expect(JOB_CARE_TERMS.candidateContactCreditCost).toBe(1);
  });

  it("limits public applications to 30 per hour", () => {
    expect(JOB_CARE_TERMS.publicApplicationLimitPerHour).toBe(30);
  });

  it("preserves the 22-credit pack price and stated comparison price", () => {
    expect(JOB_CARE_TERMS.creditPack.jobCredits).toBe(22);
    expect(JOB_CARE_TERMS.creditPack.amountRupees).toBe(9999);
    expect(JOB_CARE_TERMS.creditPack.previousAmountRupees).toBe(15378);
    expect(JOB_CARE_TERMS.creditPack.discountPercent).toBe(35);
    expect(JOB_CARE_TERMS.creditPack.monthlyRateRupees).toBe(833);
  });

  it("preserves the annual unlimited plan and its included candidate credits", () => {
    expect(JOB_CARE_TERMS.unlimitedPlan.amountRupees).toBe(9999);
    expect(JOB_CARE_TERMS.unlimitedPlan.previousAmountRupees).toBe(15999);
    expect(JOB_CARE_TERMS.unlimitedPlan.databaseCredits).toBe(1000);
    expect(JOB_CARE_TERMS.unlimitedPlan.activeJobSlots).toBe(1);
    expect(JOB_CARE_TERMS.unlimitedPlan.discountPercent).toBe(37);
    expect(JOB_CARE_TERMS.annualTermDays).toBe(365);
  });
});