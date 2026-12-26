export type SpeakingPartId = "part1" | "part2" | "part3";

export interface SpeakingTopic {
  id: string;
  part: SpeakingPartId;
  title: string;
  category: string;
  prepSeconds: number;
  speakSeconds: number;
  promptIntro: string;
  questions: string[];
  bandTips: string[];
  usefulPhrases: string[];
}

export const SPEAKING_PARTS: {
  id: SpeakingPartId;
  label: string;
  duration: string;
  summary: string;
}[] = [
  {
    id: "part1",
    label: "Part 1 · Interview",
    duration: "4–5 mins",
    summary: "Short everyday questions on familiar topics like home, study, and habits.",
  },
  {
    id: "part2",
    label: "Part 2 · Cue Card",
    duration: "1 min prep + 2 min talk",
    summary: "Speak continuously for 1–2 minutes using the cue card bullet points.",
  },
  {
    id: "part3",
    label: "Part 3 · Discussion",
    duration: "4–5 mins",
    summary: "Deeper abstract questions exploring causes, comparisons, and future trends.",
  },
];

export const SPEAKING_TOPICS: SpeakingTopic[] = [
  {
    id: "p1-hometown",
    part: "part1",
    title: "Hometown & Neighbourhood",
    category: "Everyday Life",
    prepSeconds: 0,
    speakSeconds: 90,
    promptIntro: "Answer each question naturally in 2–4 sentences with a quick reason or example.",
    questions: [
      "Where is your hometown, and what is it best known for?",
      "What do you like most about the neighbourhood you live in now?",
      "Has your hometown changed much over the last ten years?",
      "Would you say it is a good place for young people to live? Why?",
    ],
    bandTips: [
      "Avoid one-word answers—always add a reason or a short contrast.",
      "Use present perfect for changes over time (e.g., 'It has become much busier...').",
    ],
    usefulPhrases: [
      "vibrant atmosphere",
      "well-connected by public transport",
      "undergone rapid development",
      "a strong sense of community",
    ],
  },
  {
    id: "p1-work-study",
    part: "part1",
    title: "Work, Studies & Future Plans",
    category: "Career & Education",
    prepSeconds: 0,
    speakSeconds: 90,
    promptIntro: "Keep your tone conversational and avoid sounding rehearsed.",
    questions: [
      "Do you work or are you currently a student?",
      "Why did you choose your current field of study or job?",
      "What part of your daily work or classes do you enjoy the most?",
      "Do you have any plans to learn a new skill in the near future?",
    ],
    bandTips: [
      "Vary your tense naturally between past choice, present routine, and future intention.",
      "Group related details instead of listing single adjectives.",
    ],
    usefulPhrases: [
      "drawn to the field because...",
      "hands-on experience",
      "challenging yet rewarding",
      "broaden my horizons",
    ],
  },
  {
    id: "p1-daily-habits",
    part: "part1",
    title: "Daily Routine & Free Time",
    category: "Lifestyle",
    prepSeconds: 0,
    speakSeconds: 90,
    promptIntro: "Use frequency expressions and natural time markers.",
    questions: [
      "What does a typical weekday morning look like for you?",
      "Do you prefer spending your free time indoors or outdoors?",
      "Is there a hobby you used to enjoy as a child that you still do today?",
      "How do you usually unwind after a busy week?",
    ],
    bandTips: [
      "Use 'used to' or 'would' when talking about childhood habits.",
      "Show range with phrases like 'nine times out of ten' or 'whenever I get the chance'.",
    ],
    usefulPhrases: [
      "stick to a structured routine",
      "recharge my batteries",
      "catch up on reading",
      "strike a healthy balance",
    ],
  },
  {
    id: "p1-technology",
    part: "part1",
    title: "Technology & Daily Apps",
    category: "Modern Life",
    prepSeconds: 0,
    speakSeconds: 90,
    promptIntro: "Explain how technology helps—or distracts—you in real life.",
    questions: [
      "How much time do you usually spend on your smartphone each day?",
      "Which app or website do you find most useful for learning?",
      "Do you prefer reading news online or in print?",
      "Are there times when you deliberately switch off your devices?",
    ],
    bandTips: [
      "Compare two sides briefly ('While it's convenient..., it can also...').",
      "Pronounce technical collocations clearly and evenly.",
    ],
    usefulPhrases: [
      "indispensable tool",
      "cut down on screen time",
      "at my fingertips",
      "stay focused without notifications",
    ],
  },
  {
    id: "p2-skill-learned",
    part: "part2",
    title: "A Practical Skill You Learned",
    category: "Cue Card · Experience",
    prepSeconds: 60,
    speakSeconds: 120,
    promptIntro: "Describe a practical skill you learned (such as cooking, driving, or coding). You should say:",
    questions: [
      "What the skill is",
      "When and where you learned it",
      "Who helped you or how you practiced it",
      "And explain why this skill has been useful to you",
    ],
    bandTips: [
      "Use the 1-minute prep to jot 4–5 keywords, not full sentences.",
      "Spend ~20 seconds on background and ~60 seconds on the story & impact.",
    ],
    usefulPhrases: [
      "steep learning curve",
      "trial and error",
      "gradually built up my confidence",
      "paid off in the long run",
    ],
  },
  {
    id: "p2-memorable-journey",
    part: "part2",
    title: "A Memorable Journey You Took",
    category: "Cue Card · Travel",
    prepSeconds: 60,
    speakSeconds: 120,
    promptIntro: "Describe a memorable journey you made recently. You should say:",
    questions: [
      "Where you went and how you travelled",
      "Who you travelled with",
      "What happened during the journey",
      "And explain why this journey was memorable for you",
    ],
    bandTips: [
      "Use past continuous for background scenes ('We were driving through...') and past simple for key events.",
      "Include one sensory detail (weather, scenery, or atmosphere) to sound natural.",
    ],
    usefulPhrases: [
      "scenic route",
      "smooth sailing until...",
      "left a lasting impression",
      "look back on it fondly",
    ],
  },
  {
    id: "p2-inspiring-person",
    part: "part2",
    title: "Someone Who Inspired You",
    category: "Cue Card · People",
    prepSeconds: 60,
    speakSeconds: 120,
    promptIntro: "Describe a teacher, mentor, or family member who inspired you. You should say:",
    questions: [
      "Who this person is and how you know them",
      "What qualities they have",
      "What they did that influenced you",
      "And explain how they changed your perspective or goals",
    ],
    bandTips: [
      "Give one concrete example of something they said or did instead of only listing adjectives.",
      "Keep speaking past the 90-second mark by reflecting on how you apply their advice today.",
    ],
    usefulPhrases: [
      "lead by example",
      "approachable and patient",
      "instilled a sense of discipline",
      "shaped the way I approach...",
    ],
  },
  {
    id: "p2-quiet-place",
    part: "part2",
    title: "A Quiet Place You Like to Visit",
    category: "Cue Card · Places",
    prepSeconds: 60,
    speakSeconds: 120,
    promptIntro: "Describe a quiet place where you like to study or relax. You should say:",
    questions: [
      "Where this place is located",
      "When and how often you go there",
      "What you usually do while you are there",
      "And explain why you enjoy spending time in this place",
    ],
    bandTips: [
      "Contrast the quietness of this spot with the busy pace of daily life.",
      "Use relative clauses naturally ('which overlooks...', 'where I can focus...').",
    ],
    usefulPhrases: [
      "tucked away from the hustle and bustle",
      "peaceful sanctuary",
      "clear my head",
      "conducive to deep focus",
    ],
  },
  {
    id: "p3-education-tech",
    part: "part3",
    title: "Online Learning vs. Classrooms",
    category: "Abstract Discussion",
    prepSeconds: 0,
    speakSeconds: 120,
    promptIntro: "Give developed, balanced answers with reasons, examples, and broader societal perspective.",
    questions: [
      "Why do you think online courses have become so popular in recent years?",
      "What skills are harder to learn online compared with a traditional classroom?",
      "How might artificial intelligence change the role of teachers over the next decade?",
    ],
    bandTips: [
      "Speak in general terms ('In many countries...', 'For most learners...') rather than only about yourself.",
      "Use clear signposting: 'On the one hand...', 'Having said that...'.",
    ],
    usefulPhrases: [
      "democratize access to education",
      "peer-to-peer interaction",
      "self-discipline is essential",
      "complement rather than replace",
    ],
  },
  {
    id: "p3-urban-life",
    part: "part3",
    title: "Cities, Environment & Public Spaces",
    category: "Society & Environment",
    prepSeconds: 0,
    speakSeconds: 120,
    promptIntro: "Structure each answer around a clear point, explanation, and real-world example.",
    questions: [
      "Why are green spaces important in rapidly growing cities?",
      "Should governments prioritize public transport over building wider roads?",
      "How can local communities encourage residents to reduce everyday waste?",
    ],
    bandTips: [
      "Use conditionals ('If municipalities invest in..., residents are far more likely to...').",
      "Maintain steady pace—don't rush to finish early.",
    ],
    usefulPhrases: [
      "mitigate urban heat",
      "long-term sustainability",
      "shift in public mindset",
      "cost-effective infrastructure",
    ],
  },
  {
    id: "p3-work-culture",
    part: "part3",
    title: "Modern Work & Career Choices",
    category: "Economy & Society",
    prepSeconds: 0,
    speakSeconds: 120,
    promptIntro: "Compare generations or cultures to add depth to your Part 3 answers.",
    questions: [
      "How have people's expectations of a good job changed compared with their parents' generation?",
      "Is job satisfaction more important than a high salary? Why or why not?",
      "What challenges do remote workers face when collaborating across teams?",
    ],
    bandTips: [
      "Use comparative structures ('Far more than in the past...', 'Whereas earlier generations valued...').",
      "Pause briefly to think using natural fillers like 'That's an interesting point—I'd say...'.",
    ],
    usefulPhrases: [
      "work-life integration",
      "career mobility",
      "intrinsic motivation",
      "spontaneous collaboration",
    ],
  },
];
