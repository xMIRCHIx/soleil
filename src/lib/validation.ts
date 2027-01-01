import { z } from 'zod';

export const goalSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(180),
  description: z.string().max(2000).default(''),
  category: z.string().trim().min(1).max(60),
  timeframe: z.enum(['yearly', 'quarterly', 'monthly', 'weekly', 'vision']),
  goalType: z.enum(['numerical', 'milestone', 'completion']),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  startValue: z.number().finite().default(0),
  targetValue: z.number().finite().min(0),
  currentValue: z.number().finite().min(0),
  unit: z.string().max(30).default('%'),
  deadline: z.string().optional(),
  year: z.number().int().min(2024).max(2100),
  metricScope: z.enum(['personal', 'company_revenue', 'company_valuation']).default('personal'),
  isVision: z.boolean().default(false),
});

export const taskSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(200),
  category: z.string().trim().min(1).max(50),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  dueTime: z.string().optional(),
  estimatedMinutes: z.number().int().min(1).max(1440),
  recurrenceRule: z.enum(['daily', 'weekdays', 'weekly', 'monthly']).nullable(),
});

export const transactionSchema = z.object({
  txType: z.enum(['income', 'expense', 'savings', 'transfer', 'refund']),
  amountRupees: z.number().positive('Amount must be greater than zero'),
  txDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  earnedYear: z.number().int().min(2020).max(2100),
  category: z.string().trim().min(1).max(60),
  scope: z.enum(['personal', 'business', 'family']),
  description: z.string().max(300).default(''),
});

export const receivableSchema = z.object({
  label: z.string().trim().min(2, 'Label is required').max(140),
  sourceType: z.enum(['salary', 'project', 'retainer', 'freelance', 'other']),
  totalRupees: z.number().min(0),
  receivedRupees: z.number().min(0),
  earnedYear: z.number().int().min(2020).max(2100),
  expectedDate: z.string().optional(),
  amountTbd: z.boolean().default(false),
  notes: z.string().max(600).default(''),
});

export const clientSchema = z.object({
  name: z.string().trim().min(1, 'Client name is required').max(120),
  businessName: z.string().max(120).default(''),
  phone: z.string().max(30).default(''),
  email: z.string().email('Invalid email').or(z.literal('')).default(''),
  city: z.string().max(80).default(''),
  serviceRequired: z.string().max(140).default(''),
  leadSource: z.string().max(80).default(''),
  projectValueRupees: z.number().min(0).default(0),
  quotedPriceRupees: z.number().min(0).default(0),
  expectedBudgetRupees: z.number().min(0).default(0),
  advanceRupees: z.number().min(0).default(0),
});

export const backupSnapshotSchema = z.object({
  version: z.number().int().min(1),
  exportedAt: z.string(),
  profile: z.object({
    id: z.string(),
    displayName: z.string(),
    fullName: z.string(),
  }).passthrough(),
  yearPlans: z.array(z.any()),
  goals: z.array(z.any()),
  tasks: z.array(z.any()),
  habits: z.array(z.any()),
  habitLogs: z.array(z.any()),
  diaryEntries: z.array(z.any()),
  futureLetters: z.array(z.any()),
  accounts: z.array(z.any()),
  clients: z.array(z.any()),
  receivables: z.array(z.any()),
  transactions: z.array(z.any()),
  budgets: z.array(z.any()),
  contentItems: z.array(z.any()),
  followerSnapshots: z.array(z.any()),
  healthLogs: z.array(z.any()),
  books: z.array(z.any()),
  learningSkills: z.array(z.any()),
  moodLogs: z.array(z.any()),
  lettingGoItems: z.array(z.any()),
  dreams: z.array(z.any()),
  memories: z.array(z.any()),
  reviews: z.array(z.any()),
  accomplishments: z.array(z.any()).optional().default([]),
  dailySummaries: z.array(z.any()).optional().default([]),
});
