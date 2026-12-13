package com.isolative.hrms;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EndToEndWorkflowIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;

    @Test
    void criticalTwentyStepEndToEndWorkflow() throws Exception {
        // 0. Clean setup check & initialization
        mockMvc.perform(get("/api/setup/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.initialized").value(false));

        String initBody = """
                {
                  "companyName": "Isolative Electrical Pvt. Ltd.",
                  "timezone": "Asia/Kolkata",
                  "workWeekPattern": "MON_SAT",
                  "adminFullName": "System Super Admin",
                  "adminUsername": "superadmin",
                  "adminEmail": "admin@isolative.local",
                  "adminPassword": "AdminPassword123"
                }
                """;
        mockMvc.perform(post("/api/setup/initialize")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(initBody))
                .andExpect(status().isCreated());

        // Setup must lock permanently
        mockMvc.perform(post("/api/setup/initialize")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(initBody))
                .andExpect(status().isForbidden());

        // 1. Super Admin logs in
        String adminToken = login("superadmin", "AdminPassword123");

        // 2. Super Admin creates HR, Manager, and Finance accounts
        createUser(adminToken, "hrmanager", "hr@isolative.local", "HR Manager", "HrPass1234", "HR_MANAGER");
        createUser(adminToken, "financeuser", "finance@isolative.local", "Finance Officer", "FinPass1234", "FINANCE_OFFICER");

        String hrToken = login("hrmanager", "HrPass1234");
        String finToken = login("financeuser", "FinPass1234");

        // 3. HR creates a department
        MvcResult deptRes = mockMvc.perform(post("/api/departments")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"ENG","name":"Electrical Engineering","description":"Core R&D"}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        long deptId = readJson(deptRes).at("/data/id").asLong();

        // 4. HR creates designations
        MvcResult desigRes = mockMvc.perform(post("/api/designations")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"SR_ENG","title":"Senior Electrical Engineer","levelRank":2,"departmentId":%d}
                                """.formatted(deptId)))
                .andExpect(status().isOk())
                .andReturn();
        long desigId = readJson(desigRes).at("/data/id").asLong();

        // 5. HR adds Manager & Employee with user accounts
        MvcResult mgrRes = mockMvc.perform(post("/api/employees")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "firstName":"Rajesh","lastName":"Kulkarni","email":"rajesh.mgr@isolative.local",
                                  "joiningDate":"2024-01-10","departmentId":%d,"designationId":%d,
                                  "employmentType":"FULL_TIME","createUserAccount":true,
                                  "username":"mgr_rajesh","initialPassword":"MgrPass1234","roleCode":"DEPARTMENT_MANAGER"
                                }
                                """.formatted(deptId, desigId)))
                .andExpect(status().isOk())
                .andReturn();
        long mgrEmpId = readJson(mgrRes).at("/data/id").asLong();

        MvcResult empRes = mockMvc.perform(post("/api/employees")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "firstName":"Aarav","lastName":"Sharma","email":"aarav@isolative.local",
                                  "joiningDate":"2025-02-01","departmentId":%d,"designationId":%d,
                                  "reportingManagerId":%d,"employmentType":"FULL_TIME","createUserAccount":true,
                                  "username":"emp_aarav","initialPassword":"EmpPass1234","roleCode":"EMPLOYEE"
                                }
                                """.formatted(deptId, desigId, mgrEmpId)))
                .andExpect(status().isOk())
                .andReturn();
        long empId = readJson(empRes).at("/data/id").asLong();

        // 7. Employee logs in & 8. marks manual attendance
        String empToken = login("emp_aarav", "EmpPass1234");
        String mgrToken = login("mgr_rajesh", "MgrPass1234");

        mockMvc.perform(post("/api/attendance/check-in")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk());

        // 9 & 10. Biometric simulator generates event & syncs
        MvcResult devRes = mockMvc.perform(post("/api/biometric/devices")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"deviceCode":"BIO-SIM-01","deviceName":"Main Gate Simulator","vendorAdapter":"SIMULATED","timezone":"Asia/Kolkata"}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        long deviceId = readJson(devRes).at("/data/id").asLong();

        mockMvc.perform(post("/api/biometric/mappings")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"deviceId":%d,"employeeId":%d,"deviceUserCode":"1001"}
                                """.formatted(deviceId, empId)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/biometric/simulate")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"deviceId":%d,"deviceUserCode":"1001","timestamp":"%s","punchType":"OUT","syncImmediately":true}
                                """.formatted(deviceId, Instant.now().toString())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.eventsProcessed").value(1));

        // 11-14. Leave configuration, application, manager approval & attendance update
        MvcResult ltRes = mockMvc.perform(post("/api/leaves/types")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"CL","name":"Casual Leave","paid":true,"allowHalfDay":true,"requiresDocument":false,"defaultAnnualQuota":12,"carryForwardAllowed":false,"maxCarryForward":0}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        long leaveTypeId = readJson(ltRes).at("/data/id").asLong();

        LocalDate leaveDate = LocalDate.now().plusDays(5);
        mockMvc.perform(post("/api/leaves/allocate")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"employeeId":%d,"leaveTypeId":%d,"year":%d,"days":12}
                                """.formatted(empId, leaveTypeId, leaveDate.getYear())))
                .andExpect(status().isOk());

        MvcResult lrRes = mockMvc.perform(post("/api/leaves")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"leaveTypeId":%d,"startDate":"%s","endDate":"%s","partialDay":false,"reason":"Family function"}
                                """.formatted(leaveTypeId, leaveDate, leaveDate)))
                .andExpect(status().isOk())
                .andReturn();
        long leaveReqId = readJson(lrRes).at("/data/id").asLong();

        mockMvc.perform(put("/api/leaves/" + leaveReqId + "/approve")
                        .header("Authorization", "Bearer " + mgrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"comments":"Approved by manager"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        mockMvc.perform(get("/api/leaves/balances/my?year=" + leaveDate.getYear())
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].availableDays").value(11.0));

        // 15-19. Finance configures statutory rule, salary structure, runs & locks payroll, employee downloads PDF payslip
        MvcResult srRes = mockMvc.perform(post("/api/payroll/statutory-rules")
                        .header("Authorization", "Bearer " + finToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "ruleCode":"IN_FY26","ruleName":"India Statutory FY26","effectiveFrom":"2025-01-01",
                                  "employeePfRate":0.12,"employerPfRate":0.12,"pfWageCeiling":15000.00,
                                  "esiEmployeeRate":0.0075,"esiEmployerRate":0.0325,"esiGrossCeiling":21000.00,
                                  "professionalTaxFlat":200.00,"professionalTaxThreshold":10000.00,
                                  "tdsAnnualExemption":700000.00,"tdsFlatRate":0.10
                                }
                                """))
                .andExpect(status().isOk())
                .andReturn();
        long statRuleId = readJson(srRes).at("/data/id").asLong();

        mockMvc.perform(post("/api/payroll/structures")
                        .header("Authorization", "Bearer " + finToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employeeId":%d,"effectiveFrom":"2025-02-01",
                                  "basicSalary":30000.00,"hra":12000.00,"conveyanceAllowance":3000.00,"otherAllowances":5000.00,
                                  "pfApplicable":true,"esiApplicable":false,"ptApplicable":true,"statutoryRuleId":%d
                                }
                                """.formatted(empId, statRuleId)))
                .andExpect(status().isOk());

        LocalDate today = LocalDate.now();
        MvcResult runRes = mockMvc.perform(post("/api/payroll/process")
                        .header("Authorization", "Bearer " + finToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"year":%d,"month":%d}
                                """.formatted(today.getYear(), today.getMonthValue())))
                .andExpect(status().isOk())
                .andReturn();
        long runId = readJson(runRes).at("/data/id").asLong();

        mockMvc.perform(put("/api/payroll/runs/" + runId + "/status?status=APPROVED")
                        .header("Authorization", "Bearer " + finToken))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/payroll/runs/" + runId + "/status?status=LOCKED")
                        .header("Authorization", "Bearer " + finToken))
                .andExpect(status().isOk());

        MvcResult psListRes = mockMvc.perform(get("/api/payroll/my-payslips")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andReturn();
        long payslipId = readJson(psListRes).at("/data/0/id").asLong();

        MvcResult pdfRes = mockMvc.perform(get("/api/payroll/payslips/" + payslipId + "/download")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andReturn();
        assertThat(pdfRes.getResponse().getContentAsByteArray().length).isGreaterThan(500);

        // 20. Audit logs recorded operations
        mockMvc.perform(get("/api/audit-logs")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(org.hamcrest.Matchers.greaterThan(5)));
    }

    private String login(String username, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","password":"%s"}
                                """.formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn();
        return readJson(res).at("/data/token").asText();
    }

    private void createUser(String adminToken, String username, String email, String fullName, String password, String role) throws Exception {
        mockMvc.perform(post("/api/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","email":"%s","fullName":"%s","password":"%s","roleCodes":["%s"]}
                                """.formatted(username, email, fullName, password, role)))
                .andExpect(status().isOk());
    }

    private JsonNode readJson(MvcResult res) throws Exception {
        return objectMapper.readTree(res.getResponse().getContentAsString());
    }
}
