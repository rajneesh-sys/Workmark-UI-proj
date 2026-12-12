import { describe, expect, it } from "vitest";
import { UserRole } from "../../types/auth";
import { getNavigationForRole } from "../../config/navigation";
import {
  canAccessArea,
  canEditCompanyProfile,
  getRoleLandingPath,
  hasAnyRole,
} from "./permissions";

describe("role access utilities", () => {
  it("keeps company profile editing exclusive to Company Admin", () => {
    expect(canEditCompanyProfile(UserRole.CompanyAdmin)).toBe(true);
    expect(canEditCompanyProfile(UserRole.HR)).toBe(false);
    expect(canEditCompanyProfile(UserRole.Manager)).toBe(false);
  });

  it("limits platform onboarding to Super Admin", () => {
    expect(canAccessArea(UserRole.SuperAdmin, "platformOnboarding")).toBe(true);
    expect(canAccessArea(UserRole.CompanyAdmin, "platformOnboarding")).toBe(
      false,
    );
    expect(canAccessArea(null, "platformOnboarding")).toBe(false);
  });

  it("supports all five audited backend roles", () => {
    const roles = [
      UserRole.SuperAdmin,
      UserRole.CompanyAdmin,
      UserRole.HR,
      UserRole.Manager,
      UserRole.Employee,
    ];

    for (const role of roles) {
      expect(hasAnyRole(role, roles)).toBe(true);
    }
    expect(hasAnyRole(undefined, roles)).toBe(false);
  });

  it("routes every audited role to the role-dispatched workspace", () => {
    expect(getRoleLandingPath(UserRole.SuperAdmin)).toBe("/workspace");
    expect(getRoleLandingPath(UserRole.CompanyAdmin)).toBe("/workspace");
    expect(getRoleLandingPath(UserRole.HR)).toBe("/workspace");
    expect(getRoleLandingPath(UserRole.Manager)).toBe("/workspace");
    expect(getRoleLandingPath(UserRole.Employee)).toBe("/workspace");
  });

  it("builds navigation from each role’s audited capabilities", () => {
    expect(
      getNavigationForRole(UserRole.SuperAdmin).map((item) => item.label),
    ).toContain("Companies");
    for (const role of [
      UserRole.CompanyAdmin,
      UserRole.HR,
      UserRole.Manager,
      UserRole.Employee,
    ]) {
      expect(
        getNavigationForRole(role).map((item) => item.label),
      ).not.toContain("Companies");
    }
    expect(
      getNavigationForRole(UserRole.SuperAdmin).map((item) => item.label),
    ).toContain("Company onboarding");
    expect(
      getNavigationForRole(UserRole.SuperAdmin).map((item) => item.label),
    ).not.toContain("People");
    expect(
      getNavigationForRole(UserRole.HR).map((item) => item.label),
    ).toContain("People");
    expect(
      getNavigationForRole(UserRole.Manager).map((item) => item.label),
    ).toContain("People");
    expect(
      getNavigationForRole(UserRole.Employee).map((item) => item.label),
    ).not.toContain("People");
    expect(
      getNavigationForRole(UserRole.Employee).map((item) => item.label),
    ).toContain("Leave");
    expect(
      getNavigationForRole(UserRole.CompanyAdmin).map((item) => item.label),
    ).toContain("User accounts");
    expect(
      getNavigationForRole(UserRole.HR).map((item) => item.label),
    ).not.toContain("User accounts");
    for (const role of [
      UserRole.CompanyAdmin,
      UserRole.HR,
      UserRole.Manager,
      UserRole.Employee,
    ]) {
      expect(
        getNavigationForRole(role).find((item) => item.label === "Reports"),
      ).toMatchObject({ href: "/reporting" });
    }
    expect(
      getNavigationForRole(UserRole.SuperAdmin).map((item) => item.label),
    ).not.toContain("Reports");
  });
});
