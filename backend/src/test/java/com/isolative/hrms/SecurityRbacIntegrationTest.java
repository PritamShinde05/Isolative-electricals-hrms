package com.isolative.hrms;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.isolative.hrms.role.RoleRepository;
import com.isolative.hrms.user.User;
import com.isolative.hrms.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Set;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_CLASS)
class SecurityRbacIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private String employeeToken;
    private String recruiterToken;
    private String hrToken;

    @BeforeEach
    void setupUsers() throws Exception {
        if (userRepository.count() == 0) {
            seedUser("sec_emp", "sec_emp@isolative.local", "Employee User", "EmpPass123", "EMPLOYEE");
            seedUser("sec_rec", "sec_rec@isolative.local", "Recruiter User", "RecPass123", "RECRUITER");
            seedUser("sec_hr", "sec_hr@isolative.local", "HR User", "HrPass1234", "HR_MANAGER");
        }
        employeeToken = login("sec_emp", "EmpPass123");
        recruiterToken = login("sec_rec", "RecPass123");
        hrToken = login("sec_hr", "HrPass1234");
    }

    @Test
    void unauthenticatedRequestsAreRejected() throws Exception {
        mockMvc.perform(get("/api/employees")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/audit-logs")).andExpect(status().isForbidden());
    }

    @Test
    void employeeCannotAccessAdminOrPayrollOrFullDirectory() throws Exception {
        mockMvc.perform(get("/api/users").header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/audit-logs").header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/employees").header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/payroll/history").header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void recruiterCannotAccessConfidentialPayrollOrEmployees() throws Exception {
        mockMvc.perform(get("/api/payroll/history").header("Authorization", "Bearer " + recruiterToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/employees").header("Authorization", "Bearer " + recruiterToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void hrCannotAccessSuperAdminUsersOrFinancePayrollProcess() throws Exception {
        mockMvc.perform(get("/api/users").header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/payroll/process")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"year\":2026,\"month\":1}"))
                .andExpect(status().isForbidden());
    }

    private void seedUser(String username, String email, String fullName, String pwd, String roleCode) {
        User u = new User();
        u.setUsername(username);
        u.setEmail(email);
        u.setFullName(fullName);
        u.setPasswordHash(passwordEncoder.encode(pwd));
        u.setRoles(Set.of(roleRepository.findByCode(roleCode).orElseThrow()));
        userRepository.save(u);
    }

    private String login(String u, String p) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + u + "\",\"password\":\"" + p + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).at("/data/token").asText();
    }
}
