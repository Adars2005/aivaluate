import { z } from "zod";

export const AnswerRegionSchema = z.object({
  pageIndex: z.number().int().min(0),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
});

export const GradedQuestionSchema = z.object({
  displayNumber: z.string(),
  parentNumber: z.string().optional().default(""),
  subpart: z.string().nullable().optional().default(null),
  text: z.string().optional().default(""),
  maxMarks: z.number().optional().default(1),
  awardedMarks: z.number().optional().default(0),
  // Accept any string; normalize.ts maps aliases like "partially_correct".
  status: z.string().optional().default("unanswered"),
  feedback: z.string().optional().default(""),
  transcribedAnswer: z.string().optional().default(""),
  regions: z.array(AnswerRegionSchema).optional().default([]),
});

export const UnmatchedAnswerSchema = z.object({
  transcribedText: z.string().optional().default(""),
  regions: z.array(AnswerRegionSchema).optional().default([]),
});

export const EvaluationResponseSchema = z.object({
  questions: z.array(GradedQuestionSchema),
  unmatchedAnswers: z.array(UnmatchedAnswerSchema).optional().default([]),
  overallSummary: z.string().optional().default(""),
});

export type EvaluationResponse = z.infer<typeof EvaluationResponseSchema>;

const regionSchema = {
  type: "object",
  properties: {
    pageIndex: { type: "number" },
    x: { type: "number" },
    y: { type: "number" },
    width: { type: "number" },
    height: { type: "number" },
  },
  required: ["pageIndex", "x", "y", "width", "height"],
} as const;

/** OpenRouter json_schema. Kept in sync with EvaluationResponseSchema. */
export const responseSchema = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          displayNumber: { type: "string" },
          parentNumber: { type: "string" },
          subpart: { type: ["string", "null"] },
          text: { type: "string" },
          maxMarks: { type: "number" },
          awardedMarks: { type: "number" },
          status: { type: "string" },
          feedback: { type: "string" },
          transcribedAnswer: { type: "string" },
          regions: { type: "array", items: regionSchema },
        },
        required: [
          "displayNumber", "parentNumber", "subpart", "text", "maxMarks",
          "awardedMarks", "status", "feedback", "transcribedAnswer", "regions",
        ],
      },
    },
    unmatchedAnswers: {
      type: "array",
      items: {
        type: "object",
        properties: {
          transcribedText: { type: "string" },
          regions: { type: "array", items: regionSchema },
        },
        required: ["transcribedText", "regions"],
      },
    },
    overallSummary: { type: "string" },
  },
  required: ["questions", "unmatchedAnswers", "overallSummary"],
} as const;
