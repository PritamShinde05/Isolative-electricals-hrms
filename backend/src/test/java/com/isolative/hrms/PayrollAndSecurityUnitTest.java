package com.isolative.hrms;

import com.isolative.hrms.auth.PasswordValidator;
import com.isolative.hrms.common.exception.BusinessRuleException;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.math.RoundingMode;

import static org.junit.jupiter.api.Assertions.*;

class PayrollAndSecurityUnitTest {

    @Test
    void passwordValidatorEnforcesComplexity() {
        assertThrows(BusinessRuleException.class, () -> PasswordValidator.validate("short"));
        assertThrows(BusinessRuleException.class, () -> PasswordValidator.validate("alllowercase1"));
        assertThrows(BusinessRuleException.class, () -> PasswordValidator.validate("ALLUPPERCASE1"));
        assertThrows(BusinessRuleException.class, () -> PasswordValidator.validate("NoDigitsHere"));
        assertDoesNotThrow(() -> PasswordValidator.validate("ValidPass123"));
    }

    @Test
    void bigDecimalStatutoryCalculationPrecisionIsExact() {
        BigDecimal basic = new BigDecimal("30000.00");
        BigDecimal pfCeiling = new BigDecimal("15000.00");
        BigDecimal pfRate = new BigDecimal("0.1200");
        BigDecimal employeePf = basic.min(pfCeiling).multiply(pfRate).setScale(2, RoundingMode.HALF_UP);
        assertEquals(new BigDecimal("1800.00"), employeePf);

        BigDecimal esiEligibleGross = new BigDecimal("18500.00");
        BigDecimal esiRate = new BigDecimal("0.0075");
        BigDecimal empEsi = esiEligibleGross.multiply(esiRate).setScale(2, RoundingMode.HALF_UP);
        assertEquals(new BigDecimal("138.75"), empEsi);
    }
}
