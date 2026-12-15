import { z } from 'zod';
import {
  MAX_WORKLOAD_LINES,
  ProviderIdSchema,
  QualityRequirementSchema,
  TaskTypeSchema,
} from './intake-schema';

export const WorkloadLineRequestSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(80),
  provider: ProviderIdSchema,
  modelId: z.string().trim().min(1).max(80),
  requestsPerMonth: z.number().finite().min(0).max(1_000_000_000),
  avgInputTokens: z.number().finite().min(0).max(1_000_000),
  avgOutputTokens: z.number().finite().min(0).max(200_000),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixShare: z.number().finite().min(0).max(1),
  deferrableBatchShare: z.number().finite().min(0).max(1),
  inferredFields: z.array(z.string()).optional(),
});

export const SaveReportRequestSchema = z.object({
  lines: z.array(WorkloadLineRequestSchema).min(1).max(MAX_WORKLOAD_LINES),
});

export const LeadCaptureRequestSchema = z.object({
  email: z.string().trim().email('Please enter a valid work email address.').max(160),
  companyName: z.string().trim().max(120).optional().default(''),
  role: z.string().trim().max(80).optional().default(''),
  monthlySpendBand: z.string().trim().max(60).optional().default(''),
  alertOptIn: z.boolean().optional().default(false),
  requestedCall: z.boolean().optional().default(false),
  reportId: z.string().trim().regex(/^[A-Za-z0-9_-]{4,32}$/).optional(),
  lines: z.array(WorkloadLineRequestSchema).min(1).max(MAX_WORKLOAD_LINES).optional(),
});
