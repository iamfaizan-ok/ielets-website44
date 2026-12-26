export type ListeningPartId = "part1" | "part2" | "part3" | "part4";

export interface ListeningQuestion {
  number: number;
  type: "fill" | "mcq";
  prompt: string;
  wordLimit?: string;
  options?: string[];
  answer: string;
  acceptedAnswers?: string[];
}

export interface ListeningLine {
  speaker: string;
  text: string;
}

export interface ListeningTrack {
  id: string;
  part: ListeningPartId;
  title: string;
  context: string;
  accentNote: string;
  script: ListeningLine[];
  questions: ListeningQuestion[];
}

export const LISTENING_PARTS: {
  id: ListeningPartId;
  label: string;
  summary: string;
}[] = [
  {
    id: "part1",
    label: "Part 1 · Dialogue",
    summary: "Everyday social conversation (booking, registration, or inquiry).",
  },
  {
    id: "part2",
    label: "Part 2 · Monologue",
    summary: "Single speaker introducing a local facility, tour, or event.",
  },
  {
    id: "part3",
    label: "Part 3 · Academic",
    summary: "Two students and a tutor discussing a research assignment.",
  },
  {
    id: "part4",
    label: "Part 4 · Lecture",
    summary: "University lecture on an academic topic with note completion.",
  },
];

export const LISTENING_TRACKS: ListeningTrack[] = [
  {
    id: "l1-library-membership",
    part: "part1",
    title: "City Library Membership",
    context: "A new resident calls the local library to register for a membership card.",
    accentNote: "British / Australian Dialogue",
    script: [
      {
        speaker: "Librarian",
        text: "Good morning, Westbridge Central Library. How can I help you today?",
      },
      {
        speaker: "Caller",
        text: "Hi, I've just moved to Westbridge and I'd like to apply for a library card.",
      },
      {
        speaker: "Librarian",
        text: "Certainly. Let me take a few details. Could I have your surname, please?",
      },
      {
        speaker: "Caller",
        text: "Yes, it's Henderson. H-E-N-D-E-R-S-O-N.",
      },
      {
        speaker: "Librarian",
        text: "Thank you. And what is your street address? We only need the street name and house number.",
      },
      {
        speaker: "Caller",
        text: "It's 42 Maple Avenue. Actually, wait—sorry, my flat is number 48 Maple Avenue.",
      },
      {
        speaker: "Librarian",
        text: "Got it, 48 Maple Avenue. Standard borrowing is free, though we offer a study room pass for 15 pounds per year. Would you like that?",
      },
      {
        speaker: "Caller",
        text: "Just the free membership for now, please. When can I collect the card?",
      },
      {
        speaker: "Librarian",
        text: "We're open until 7 PM on Thursdays, so you can pick it up any time after 2 PM today. Just bring a utility bill as proof of address.",
      },
    ],
    questions: [
      {
        number: 1,
        type: "fill",
        prompt: "Applicant's surname:",
        wordLimit: "ONE WORD ONLY",
        answer: "Henderson",
        acceptedAnswers: ["henderson"],
      },
      {
        number: 2,
        type: "fill",
        prompt: "House number on Maple Avenue:",
        wordLimit: "A NUMBER ONLY",
        answer: "48",
        acceptedAnswers: ["48"],
      },
      {
        number: 3,
        type: "fill",
        prompt: "Annual fee for the optional study room pass: £ ______",
        wordLimit: "A NUMBER ONLY",
        answer: "15",
        acceptedAnswers: ["15", "fifteen"],
      },
      {
        number: 4,
        type: "mcq",
        prompt: "What must the caller bring to collect the card?",
        options: ["A passport photo", "A utility bill", "A student ID card"],
        answer: "A utility bill",
      },
    ],
  },
  {
    id: "l2-botanic-gardens",
    part: "part2",
    title: "Riverside Botanic Gardens Tour",
    context: "A guide welcomes visitors to the newly restored conservatory and walking trails.",
    accentNote: "British Monologue",
    script: [
      {
        speaker: "Guide",
        text: "Welcome everyone to the Riverside Botanic Gardens. Before we set off, let me share a quick overview of today's route.",
      },
      {
        speaker: "Guide",
        text: "The gardens were originally founded in 1894, though the glasshouse you see ahead was rebuilt after a storm in 1987.",
      },
      {
        speaker: "Guide",
        text: "We'll begin in the Tropical Wing, which houses over three hundred species of orchids. Please keep to the stone paths, as the soil beds are delicate.",
      },
      {
        speaker: "Guide",
        text: "Afterwards, we'll walk past the Japanese Lake to the Visitor Pavilion, where you can buy refreshments or pick up a free trail map.",
      },
      {
        speaker: "Guide",
        text: "One final reminder: photography for personal use is welcome, but tripods are not permitted inside the glasshouse.",
      },
    ],
    questions: [
      {
        number: 1,
        type: "fill",
        prompt: "Year the gardens were originally founded:",
        wordLimit: "A NUMBER ONLY",
        answer: "1894",
        acceptedAnswers: ["1894"],
      },
      {
        number: 2,
        type: "fill",
        prompt: "The Tropical Wing contains more than 300 species of ______.",
        wordLimit: "ONE WORD ONLY",
        answer: "orchids",
        acceptedAnswers: ["orchids", "orchid"],
      },
      {
        number: 3,
        type: "mcq",
        prompt: "What is NOT allowed inside the glasshouse?",
        options: ["Water bottles", "Tripods", "Flash photography"],
        answer: "Tripods",
      },
    ],
  },
  {
    id: "l3-research-project",
    part: "part3",
    title: "Urban Noise Research Discussion",
    context: "Two geography students, Maya and Liam, review their fieldwork data with their tutor.",
    accentNote: "Academic Discussion",
    script: [
      {
        speaker: "Maya",
        text: "Dr. Patel, Liam and I finished collecting decibel readings around the train station, and the afternoon peak was actually louder than the morning rush.",
      },
      {
        speaker: "Tutor",
        text: "Interesting. Did you record traffic volume at the same time to explain that?",
      },
      {
        speaker: "Liam",
        text: "We did, though our battery died on Tuesday, so we had to repeat Wednesday's measurements.",
      },
      {
        speaker: "Tutor",
        text: "Good call repeating it. Before you write the methodology section, make sure you mention the calibration check you ran on the microphones.",
      },
      {
        speaker: "Maya",
        text: "Got it. Should we include a comparison with the residential park site as well?",
      },
      {
        speaker: "Tutor",
        text: "Yes, keeping the park as your baseline will make the station chart far clearer.",
      },
    ],
    questions: [
      {
        number: 1,
        type: "mcq",
        prompt: "When were decibel readings highest at the train station?",
        options: ["Morning rush", "Afternoon peak", "Late evening"],
        answer: "Afternoon peak",
      },
      {
        number: 2,
        type: "fill",
        prompt: "On which day did the students repeat their measurements?",
        wordLimit: "ONE WORD ONLY",
        answer: "Wednesday",
        acceptedAnswers: ["wednesday"],
      },
      {
        number: 3,
        type: "fill",
        prompt: "The tutor advises mentioning the microphone ______ check.",
        wordLimit: "ONE WORD ONLY",
        answer: "calibration",
        acceptedAnswers: ["calibration"],
      },
    ],
  },
  {
    id: "l4-ocean-plastics",
    part: "part4",
    title: "Deep-Sea Microplastics Lecture",
    context: "An oceanography lecturer explains how microplastics travel to the ocean floor.",
    accentNote: "Academic Lecture",
    script: [
      {
        speaker: "Lecturer",
        text: "Today we're examining why plastic fragments are found even in the deepest ocean trenches.",
      },
      {
        speaker: "Lecturer",
        text: "Many polymers, such as polyethylene, are initially buoyant and float near the surface. However, once microorganisms colonize their surface—a process called biofouling—the particles become denser and begin to sink.",
      },
      {
        speaker: "Lecturer",
        text: "Deep-sea currents then act like underwater rivers, concentrating these fibres in submarine canyons rather than spreading them evenly.",
      },
      {
        speaker: "Lecturer",
        text: "Recent sediment cores show that synthetic fibres from laundry washing make up over half of the particles identified in canyon samples.",
      },
    ],
    questions: [
      {
        number: 1,
        type: "fill",
        prompt: "Process by which microbes make floating plastic sink:",
        wordLimit: "ONE WORD ONLY",
        answer: "biofouling",
        acceptedAnswers: ["biofouling"],
      },
      {
        number: 2,
        type: "fill",
        prompt: "Deep-sea currents concentrate fragments inside submarine ______.",
        wordLimit: "ONE WORD ONLY",
        answer: "canyons",
        acceptedAnswers: ["canyons", "canyon"],
      },
      {
        number: 3,
        type: "mcq",
        prompt: "What accounts for over half of the particles found in canyon sediment cores?",
        options: [
          "Fishing nets",
          "Synthetic fibres from laundry",
          "Packaging fragments",
        ],
        answer: "Synthetic fibres from laundry",
      },
    ],
  },
];
