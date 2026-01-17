import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

export const propertySchema = z.object({
  name: z.string().optional(),
  address: z.string().min(5, 'Address is required'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  zipCode: z.string().min(5, 'Zip code is required'),
  unitType: z.enum([
    'SINGLE_FAMILY',
    'MULTI_FAMILY',
    'APARTMENT',
    'CONDO',
    'TOWNHOUSE',
    'DUPLEX',
    'TRIPLEX',
    'FOURPLEX',
    'COMMERCIAL',
    'OTHER',
  ]),
  squareFootage: z.number().optional(),
  bedrooms: z.number().optional(),
  bathrooms: z.number().optional(),
  yearBuilt: z.number().optional(),
  purchasePrice: z.number().optional(),
  purchaseDate: z.string().optional(),
  monthlyRent: z.number().optional(),
  status: z.enum(['OCCUPIED', 'VACANT', 'MAINTENANCE', 'LISTED']).optional(),
  description: z.string().optional(),
  amenities: z.array(z.string()).optional(),
})

export const tenantSchema = z.object({
  propertyId: z.string().min(1, 'Property is required'),
  firstName: z.string().min(2, 'First name is required'),
  lastName: z.string().min(2, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  leaseStart: z.string().min(1, 'Lease start date is required'),
  leaseEnd: z.string().optional(),
  monthlyRent: z.number().positive('Monthly rent must be positive'),
  securityDeposit: z.number().optional(),
  emergencyContact: z.string().optional(),
  emergencyPhone: z.string().optional(),
  notes: z.string().optional(),
})

export const maintenanceTaskSchema = z.object({
  propertyId: z.string().min(1, 'Property is required'),
  componentId: z.string().optional(),
  title: z.string().min(3, 'Title is required'),
  description: z.string().optional(),
  type: z.enum([
    'ROUTINE',
    'PREVENTIVE',
    'EMERGENCY',
    'REPAIR',
    'UPGRADE',
    'INSPECTION',
  ]),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  scheduledDate: z.string().optional(),
  estimatedCost: z.number().optional(),
  vendor: z.string().optional(),
  vendorPhone: z.string().optional(),
  // Recurring task fields
  recurring: z.boolean().optional(),
  recurrenceInterval: z.number().min(1).optional(),
  recurrenceUnit: z.enum(['DAYS', 'WEEKS', 'MONTHS', 'YEARS']).optional(),
  costType: z.enum(['PER_OCCURRENCE', 'TOTAL']).optional(),
  totalBudget: z.number().optional(),
}).refine(
  (data) => {
    // If recurring is true, recurrenceInterval and recurrenceUnit are required
    if (data.recurring) {
      return data.recurrenceInterval && data.recurrenceUnit
    }
    return true
  },
  {
    message: 'Recurrence interval and unit are required for recurring tasks',
    path: ['recurrenceInterval'],
  }
).refine(
  (data) => {
    // If costType is TOTAL, totalBudget is required
    if (data.costType === 'TOTAL') {
      return data.totalBudget !== undefined && data.totalBudget > 0
    }
    return true
  },
  {
    message: 'Total budget is required when cost type is set to total',
    path: ['totalBudget'],
  }
)

export const invoiceSchema = z.object({
  propertyId: z.string().min(1, 'Property is required'),
  tenantId: z.string().min(1, 'Tenant is required'),
  amount: z.number().positive('Amount must be positive'),
  dueDate: z.string().min(1, 'Due date is required'),
  type: z.enum([
    'RENT',
    'SECURITY_DEPOSIT',
    'LATE_FEE',
    'MAINTENANCE',
    'UTILITY',
    'OTHER',
  ]).optional(),
  description: z.string().optional(),
  lateFee: z.number().optional(),
})

export const vacancyListingSchema = z.object({
  propertyId: z.string().min(1, 'Property is required'),
  title: z.string().min(5, 'Title is required'),
  description: z.string().min(20, 'Description must be at least 20 characters'),
  rentAmount: z.number().positive('Rent amount must be positive'),
  depositAmount: z.number().optional(),
  availableDate: z.string().min(1, 'Available date is required'),
  petPolicy: z.string().optional(),
  utilities: z.array(z.string()).optional(),
  leaseTerms: z.string().optional(),
  platform: z.enum([
    'INTERNAL',
    'ZILLOW',
    'CRAIGSLIST',
    'APARTMENTS_COM',
    'TRULIA',
    'REALTOR_COM',
    'FACEBOOK',
    'OTHER',
  ]),
})

export const savedSearchSchema = z.object({
  name: z.string().min(3, 'Name is required'),
  centerLat: z.number(),
  centerLng: z.number(),
  radiusMiles: z.number().min(1).max(100).optional(),
  minPrice: z.number().optional(),
  maxPrice: z.number().optional(),
  propertyTypes: z.array(z.enum([
    'SINGLE_FAMILY',
    'MULTI_FAMILY',
    'APARTMENT',
    'CONDO',
    'TOWNHOUSE',
    'DUPLEX',
    'TRIPLEX',
    'FOURPLEX',
    'COMMERCIAL',
    'OTHER',
  ])).optional(),
  minBedrooms: z.number().optional(),
  minBathrooms: z.number().optional(),
  nearUniversity: z.boolean().optional(),
  nearHospital: z.boolean().optional(),
  nearCommercial: z.boolean().optional(),
  alertEnabled: z.boolean().optional(),
})

// ==================== ACCOUNTING SCHEMAS ====================

export const chartOfAccountSchema = z.object({
  code: z.string().min(1, 'Account code is required'),
  name: z.string().min(2, 'Account name is required'),
  type: z.enum(['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE']),
  subType: z.string().optional(),
  description: z.string().optional(),
  parentId: z.string().optional(),
  isActive: z.boolean().optional(),
})

export const journalEntrySchema = z.object({
  transactionId: z.string().min(1, 'Transaction is required'),
  debitAccountId: z.string().min(1, 'Debit account is required'),
  creditAccountId: z.string().min(1, 'Credit account is required'),
  amount: z.number().positive('Amount must be positive'),
  description: z.string().optional(),
  date: z.string().min(1, 'Date is required'),
})

export const accountingTransactionSchema = z.object({
  propertyId: z.string().optional(),
  referenceNumber: z.string().optional(),
  type: z.enum([
    'INCOME',
    'EXPENSE',
    'TRANSFER',
    'JOURNAL',
    'RENT_PAYMENT',
    'SECURITY_DEPOSIT',
    'MAINTENANCE',
    'REFUND',
    'OTHER',
  ]),
  description: z.string().min(1, 'Description is required'),
  date: z.string().min(1, 'Date is required'),
  totalAmount: z.number().positive('Amount must be positive'),
  status: z.enum(['DRAFT', 'POSTED', 'VOID']).optional(),
  notes: z.string().optional(),
  entries: z.array(z.object({
    debitAccountId: z.string().min(1, 'Debit account is required'),
    creditAccountId: z.string().min(1, 'Credit account is required'),
    amount: z.number().positive('Amount must be positive'),
    description: z.string().optional(),
  })).optional(),
})

export const expenseCategorySchema = z.object({
  name: z.string().min(2, 'Category name is required'),
  description: z.string().optional(),
  color: z.string().optional(),
  icon: z.string().optional(),
  parentId: z.string().optional(),
  isActive: z.boolean().optional(),
})

export const expenseSchema = z.object({
  propertyId: z.string().optional(),
  categoryId: z.string().min(1, 'Category is required'),
  accountId: z.string().optional(),
  vendorName: z.string().optional(),
  description: z.string().min(1, 'Description is required'),
  amount: z.number().positive('Amount must be positive'),
  date: z.string().min(1, 'Date is required'),
  receiptUrl: z.string().optional(),
  isRecurring: z.boolean().optional(),
  recurrenceRule: z.string().optional(),
  taxDeductible: z.boolean().optional(),
  notes: z.string().optional(),
})

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type PropertyInput = z.infer<typeof propertySchema>
export type TenantInput = z.infer<typeof tenantSchema>
export type MaintenanceTaskInput = z.infer<typeof maintenanceTaskSchema>
export type InvoiceInput = z.infer<typeof invoiceSchema>
export type VacancyListingInput = z.infer<typeof vacancyListingSchema>
export type SavedSearchInput = z.infer<typeof savedSearchSchema>
export type ChartOfAccountInput = z.infer<typeof chartOfAccountSchema>
export type JournalEntryInput = z.infer<typeof journalEntrySchema>
export type AccountingTransactionInput = z.infer<typeof accountingTransactionSchema>
export type ExpenseCategoryInput = z.infer<typeof expenseCategorySchema>
export type ExpenseInput = z.infer<typeof expenseSchema>
