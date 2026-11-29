export interface ReadingTestItem {
  id: string;
  book: string;
  testNumber: number;
  category: "Academic" | "General";
  passageTitle: string;
  topic: string;
  questionTypes: string;
  passageIndex: number;
}

export interface ReadingBookSeries {
  name: string;
  featured?: boolean;
  description: string;
}

export const READING_BOOK_SERIES: ReadingBookSeries[] = [
  {
    name: "Cambridge Academic",
    featured: true,
    description:
      "Authentic past-paper style Academic Reading passages matching the real 60-minute exam format.",
  },
  {
    name: "Cambridge General",
    featured: true,
    description:
      "General Training workplace, everyday notices, and long-form passages modeled on official Cambridge tests.",
  },
  {
    name: "Forecast Academic",
    featured: true,
    description:
      "High-frequency Academic Reading topics curated for upcoming IELTS exam dates.",
  },
  {
    name: "IELTS Trainer Academic",
    description:
      "Guided Academic Reading sets with True/False/Not Given and matching headings practice.",
  },
  {
    name: "Collins Practice Tests",
    description:
      "Structured Academic & General Reading passages focused on skimming, scanning, and inference.",
  },
  {
    name: "Official Guide to IELTS",
    description:
      "Core exam-style Reading tests for steady accuracy and band score improvement.",
  },
  {
    name: "Recent Actual Tests",
    description:
      "Real exam-inspired reading passages recently reported by IELTS candidates.",
  },
];

export const READING_TESTS: ReadingTestItem[] = [
  {
    id: "cam19-read1",
    book: "Cambridge Academic",
    testNumber: 1,
    category: "Academic",
    passageTitle: "How Urban Micro-Forests Cool Cities",
    topic: "Environment & Urban Design",
    questionTypes: "TFNG · MCQ · Fill-in",
    passageIndex: 0,
  },
  {
    id: "cam19-read2",
    book: "Cambridge Academic",
    testNumber: 2,
    category: "Academic",
    passageTitle: "Sleep Spindles and Vocabulary Retention",
    topic: "Cognitive Neuroscience",
    questionTypes: "TFNG · MCQ · Summary",
    passageIndex: 1,
  },
  {
    id: "cam19-read3",
    book: "Cambridge Academic",
    testNumber: 3,
    category: "Academic",
    passageTitle: "Polynesian Wayfinding Across Open Ocean",
    topic: "History & Maritime Science",
    questionTypes: "TFNG · Inference · Fill-in",
    passageIndex: 2,
  },
  {
    id: "cam18-gen1",
    book: "Cambridge General",
    testNumber: 1,
    category: "General",
    passageTitle: "City Micro-Parks & Community Green Spaces",
    topic: "Community & Environment",
    questionTypes: "TFNG · MCQ · Short Answer",
    passageIndex: 0,
  },
  {
    id: "cam18-gen2",
    book: "Cambridge General",
    testNumber: 2,
    category: "General",
    passageTitle: "Healthy Sleep Habits for Adult Learners",
    topic: "Workplace & Wellbeing",
    questionTypes: "TFNG · Matching · Fill-in",
    passageIndex: 1,
  },
  {
    id: "forecast-read1",
    book: "Forecast Academic",
    testNumber: 1,
    category: "Academic",
    passageTitle: "Miyawaki Urban Canopies in Megacities",
    topic: "Climate & Architecture",
    questionTypes: "TFNG · MCQ · Summary",
    passageIndex: 0,
  },
  {
    id: "forecast-read2",
    book: "Forecast Academic",
    testNumber: 2,
    category: "Academic",
    passageTitle: "Memory Consolidation During Deep Sleep",
    topic: "Psychology & Education",
    questionTypes: "TFNG · MCQ · Fill-in",
    passageIndex: 1,
  },
  {
    id: "trainer-read1",
    book: "IELTS Trainer Academic",
    testNumber: 1,
    category: "Academic",
    passageTitle: "Celestial Navigation Without Instruments",
    topic: "Anthropology & Navigation",
    questionTypes: "TFNG · MCQ · Summary",
    passageIndex: 2,
  },
  {
    id: "trainer-read2",
    book: "IELTS Trainer Academic",
    testNumber: 2,
    category: "Academic",
    passageTitle: "Cooling Concrete Cities Naturally",
    topic: "Urban Ecology",
    questionTypes: "TFNG · Matching · Fill-in",
    passageIndex: 0,
  },
  {
    id: "collins-read1",
    book: "Collins Practice Tests",
    testNumber: 1,
    category: "Academic",
    passageTitle: "Neurobiology of Language Learning",
    topic: "Neuroscience",
    questionTypes: "TFNG · MCQ · Summary",
    passageIndex: 1,
  },
  {
    id: "collins-read2",
    book: "Collins Practice Tests",
    testNumber: 2,
    category: "General",
    passageTitle: "Pacific Voyaging & Star Compasses",
    topic: "Culture & History",
    questionTypes: "TFNG · Inference · Fill-in",
    passageIndex: 2,
  },
  {
    id: "official-read1",
    book: "Official Guide to IELTS",
    testNumber: 1,
    category: "Academic",
    passageTitle: "Urban Heat Islands & Native Woodlands",
    topic: "Environmental Science",
    questionTypes: "TFNG · MCQ · Fill-in",
    passageIndex: 0,
  },
  {
    id: "official-read2",
    book: "Official Guide to IELTS",
    testNumber: 2,
    category: "Academic",
    passageTitle: "Sleep Architecture & Recall Speed",
    topic: "Cognitive Science",
    questionTypes: "TFNG · MCQ · Summary",
    passageIndex: 1,
  },
  {
    id: "actual-read1",
    book: "Recent Actual Tests",
    testNumber: 1,
    category: "Academic",
    passageTitle: "Traditional Ocean Swell Mapping",
    topic: "Geography & Heritage",
    questionTypes: "TFNG · MCQ · Fill-in",
    passageIndex: 2,
  },
];
