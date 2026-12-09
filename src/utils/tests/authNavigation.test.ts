import { defaultAuthReturnTo, isNusStudentEmail, itemDetailsReturnTo, safeAuthReturnTo } from "../authNavigation";

describe("NUS authentication navigation", () => {
  test("accepts only the NUS student email domain", () => {
    expect(isNusStudentEmail("e1509067@u.nus.edu")).toBe(true);
    expect(isNusStudentEmail("E1509067@U.NUS.EDU ")).toBe(true);
    expect(isNusStudentEmail("student@nus.edu.sg")).toBe(false);
    expect(isNusStudentEmail("student@u.nus.edu.example.com")).toBe(false);
  });

  test("preserves report and item detail destinations", () => {
    expect(safeAuthReturnTo("/(tabs)/report")).toBe("/(tabs)/report");
    expect(safeAuthReturnTo(itemDetailsReturnTo("found", "report-123", "alerts")))
      .toBe("/item-details?type=found&id=report-123&action=alerts");
  });

  test("rejects external and unrelated redirect destinations", () => {
    expect(safeAuthReturnTo("https://example.com")).toBe(defaultAuthReturnTo);
    expect(safeAuthReturnTo("//example.com")).toBe(defaultAuthReturnTo);
    expect(safeAuthReturnTo("/(tabs)/profile?admin=true")).toBe(defaultAuthReturnTo);
    expect(safeAuthReturnTo("/(tabs)/report-evil")).toBe(defaultAuthReturnTo);
  });
});
