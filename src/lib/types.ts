export type AnswerRegion = {
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type QuestionStatus = "correct" | "partial" | "incorrect" | "unanswered" | "unmatched";

export type Question = {
  id: string;
  displayNumber: string;
  parentNumber: string;
  subpart: string | null;
  text: string;
  maxMarks: number;
  awardedMarks: number;
  status: QuestionStatus;
  feedback: string;
  regions: AnswerRegion[];
  transcribedAnswer: string;
};

export type UnmatchedAnswer = {
  id: string;
  transcribedText: string;
  regions: AnswerRegion[];
};

export type OverallSummary = {
  awarded: number;
  max: number;
  summary: string;
};

/** Cached evaluation. Stored as JSONB; reads never call the LLM. */
export type ProcessResult = {
  questions: Question[];
  unmatchedAnswers: UnmatchedAnswer[];
  overall: OverallSummary;
};

export type PageKind = "marksheet" | "question";

/** One cell of a composite LLM image, mapping back to an original page. */
export type SheetCell = {
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type SheetMap = { sheets: SheetCell[][] };

export type PageDescriptor = {
  pageIndex: number;
  kind: PageKind;
  storagePath: string;
  llmStoragePath: string;
  width?: number;
  height?: number;
};

/** In-memory upload prepared in the browser. Never persisted to localStorage. */
export type PreparedFile = {
  name: string;
  size: number;
  type: string;
  pageCount: number;
  /** Full-resolution page JPEGs for storage/review/zoom. */
  pages: string[];
  /** ≤1600px copies for the single LLM request. */
  llmPages: string[];
  /** Composite sheets used only when page count exceeds MAX_LLM_IMAGES. */
  llmSheets: string[];
  sheetMap: SheetMap;
  /** Original PDF/photo blob for download and archival. */
  original?: File;
};

export type EvaluationSummary = {
  id: string;
  title: string;
  studentName: string | null;
  subject: string | null;
  tags: string[];
  status: "pending" | "processing" | "ready" | "failed";
  sourceType: "marksheet" | "scan" | "both";
  pageCount: number;
  createdAt: string;
  updatedAt: string;
  error: string | null;
  awarded: number | null;
  max: number | null;
};

export type SignedPage = {
  pageIndex: number;
  kind: PageKind;
  url: string;
  expiresAt: string;
};

export type EvaluationDetail = EvaluationSummary & {
  result: ProcessResult | null;
  pages: SignedPage[];
  documentUrl: string | null;
  questionDocumentUrl: string | null;
  llmModel: string | null;
  llmAttempts: number;
};
