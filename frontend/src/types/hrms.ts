export type RoleCode =
  | 'SUPER_ADMIN'
  | 'HR_MANAGER'
  | 'DEPARTMENT_MANAGER'
  | 'FINANCE_OFFICER'
  | 'EMPLOYEE'
  | 'RECRUITER';

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export interface PageResult<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  fullName: string;
  roles: RoleCode[];
  permissions: string[];
  employeeId: number | null;
  employeeCode: string | null;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
}

export interface SetupStatus {
  initialized: boolean;
  companyName: string;
  timezone: string;
  backendReachable?: boolean;
}

export interface Department {
  id: number;
  code: string;
  name: string;
  description: string | null;
  headEmployeeId: number | null;
  headEmployeeName: string | null;
  active: boolean;
  activeEmployeeCount: number;
}

export interface Designation {
  id: number;
  code: string;
  title: string;
  levelRank: number;
  departmentId: number | null;
  departmentName: string | null;
  description: string | null;
  active: boolean;
}

export interface EmployeeSummary {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string | null;
  departmentId: number | null;
  departmentName: string | null;
  designationId: number | null;
  designationTitle: string | null;
  reportingManagerId: number | null;
  reportingManagerName: string | null;
  joiningDate: string;
  employmentType: string;
  employmentStatus: string;
  workLocation: string | null;
  active: boolean;
}

export interface EmployeeDetail extends EmployeeSummary {
  userId: number | null;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  gender: string | null;
  residentialAddress: string | null;
  employeeCategory: string | null;
  bankName: string | null;
  bankAccountNumber: string | null;
  ifscCode: string | null;
  panNumber: string | null;
  uanNumber: string | null;
  esicNumber: string | null;
  contacts: Array<{
    id: number;
    contactName: string;
    relationship: string;
    phone: string;
    alternatePhone: string | null;
    email: string | null;
    emergency: boolean;
  }>;
  education: Array<{
    id: number;
    degree: string;
    institution: string;
    specialization: string | null;
    passingYear: number | null;
    gradePercentage: string | null;
  }>;
  experience: Array<{
    id: number;
    companyName: string;
    jobTitle: string;
    startDate: string;
    endDate: string | null;
    responsibilities: string | null;
  }>;
  lifecycleHistory: Array<{
    id: number;
    eventType: string;
    previousValue: string | null;
    newValue: string | null;
    remarks: string | null;
    effectiveDate: string;
    recordedBy: string;
  }>;
}
