import type { steps } from "./journey";

export type Speaker = NonNullable<(typeof steps)[number]["speaker"]>;
type Reply = [choice: string, from: Speaker | "tcell", punchline: string];
type Scene = { line: string; aside: string; replies: [Reply, Reply] };
type Script = {
  title: string;
  prop: "none" | "cap" | "pencil" | "sunhat" | "hearts" | "crown";
} & Record<Speaker, Scene>;

// Each script follows the same four beats. A shared link can start on any one.
export const scripts = [
  {
    title: "The big break",
    prop: "none",
    antigen: {
      line: "My agent promised me a big part.",
      aside:
        "We gave the protein a pen for autographs. We forgot to draw hands.",
      replies: [
        [
          "Read the small print.",
          "antigen",
          "It says ‘arrive in one piece’. Nothing about leaving.",
        ],
        [
          "Where’s your dressing room?",
          "antigen",
          "The door says ‘Antigen Processing’. Sounds fancy.",
        ],
      ],
    },
    bcell: {
      line: "We just met and I’m already attached.",
      aside: "Our writers high-five over ‘attached’. It’s been ten minutes.",
      replies: [
        ["Have you tried boundaries?", "bcell", "I have an entire membrane."],
        ["Is there chemistry?", "bcell", "It’s almost exclusively chemistry."],
      ],
    },
    peptide: {
      line: "This is my big part? I’m calling my agent.",
      aside: "Peptide puts the call on speaker.",
      replies: [
        [
          "What happened?",
          "peptide",
          "The director yelled ‘cut’. The B cell took it literally.",
        ],
        ["Any luck?", "peptide", "I’m on hold. MHC II is very good at it."],
      ],
    },
    mhc: {
      line: "Our writers booked me solo. The helper T cell wants the peptide and me.",
      aside: "MHC II pauses for applause.",
      replies: [
        [
          "Who are you wearing?",
          "mhc",
          "A peptide. Vintage. You should’ve seen the original folds.",
        ],
        [
          "What if we crop the photo?",
          "tcell",
          "Sorry, I only recognise the double act.",
        ],
      ],
    },
  },
  {
    title: "The group project",
    prop: "cap",
    antigen: {
      line: "I’m the subject of a group project.",
      aside: "Protein is the only one in the shared document.",
      replies: [
        ["Did you do your part?", "antigen", "I am the part."],
        [
          "Who’s in the group?",
          "antigen",
          "Two cells and me. Wait. Who gave the B cell editing rights?",
        ],
      ],
    },
    bcell: {
      line: "I may have taken ‘grab a source’ literally.",
      aside: "Our writers rename Untitled (8) to Final (9).",
      replies: [
        [
          "Just take an excerpt.",
          "bcell",
          "Too late. I’ve taken the whole thing in.",
        ],
        ["Cite your sources.", "antigen", "I’m right here. I can hear you."],
      ],
    },
    peptide: {
      line: "B cell turned on Track Changes.",
      aside: "Peptide has lost editing privileges.",
      replies: [
        [
          "Accept all changes.",
          "peptide",
          "Well, that’s one way to get under the word count.",
        ],
        [
          "Check version history.",
          "peptide",
          "protein_final_FINAL_actually_final_small.pdf",
        ],
      ],
    },
    mhc: {
      line: "Guess who’s doing the presentation.",
      aside: "Helper T cell has joined with audio only.",
      replies: [
        [
          "Did you make slides?",
          "mhc",
          "I’m holding the visual aid as we speak.",
        ],
        [
          "Where’s the helper?",
          "tcell",
          "Here. I recognise the presenter AND the visual aid.",
        ],
      ],
    },
  },
  {
    title: "The short version",
    prop: "pencil",
    antigen: {
      line: "Immune Routes sent me a one-line brief. It folds out.",
      aside: "Protein unfolds the brief. Someone opens a window.",
      replies: [
        ["How long is it?", "antigen", "The end’s in the garden."],
        [
          "What’s your line?",
          "antigen",
          "‘I’m a folded protein.’ The rest is notes on how to say ‘I’m’.",
        ],
      ],
    },
    bcell: {
      line: "One little patch caught my eye. I took the whole protein in.",
      aside:
        "Our writers nod. They went looking for one fact and made an atlas.",
      replies: [
        [
          "Just any patch?",
          "bcell",
          "My receptor’s very particular. Like our writers with commas.",
        ],
        [
          "Could you sum it up?",
          "bcell",
          "I could. Someone take the pencil off our writers first.",
        ],
      ],
    },
    peptide: {
      line: "They said ‘keep it short’. Apparently that was just for me.",
      aside: "Our writers add a footnote to ‘short’.",
      replies: [
        [
          "How short?",
          "peptide",
          "I fit on MHC II. Our writers’ notes need a trolley.",
        ],
        [
          "Did they cut anything?",
          "peptide",
          "The B cell did. Our writers added a subplot.",
        ],
      ],
    },
    mhc: {
      line: "The peptide and I asked the helper T cell, ‘Who do you recognise?’",
      aside: "Our writers lean in, pencils poised.",
      replies: [
        ["In two words?", "tcell", "You two."],
        [
          "Give the writers a go.",
          "mhc",
          "They’re on page three. The peptide and I are still in the title.",
        ],
      ],
    },
  },
  {
    title: "One-star stay",
    prop: "sunhat",
    antigen: {
      line: "Booked a weekend in a lymph node.",
      aside: "Our travel writers recommend the node. None of them has been.",
      replies: [
        [
          "All inclusive?",
          "antigen",
          "Breakfast included. It doesn’t say for whom.",
        ],
        ["Pack light.", "antigen", "I’ve already folded everything."],
      ],
    },
    bcell: {
      line: "Welcome! We’ve been expecting your type.",
      aside: "B cell slides a waiver across the desk.",
      replies: [
        [
          "Do you need ID?",
          "bcell",
          "Just that particular patch on the surface, thanks.",
        ],
        [
          "Is there room inside?",
          "bcell",
          "For the whole protein. Checkout gets complicated.",
        ],
      ],
    },
    peptide: {
      line: "One star. Arrived in one piece.",
      aside: "Management would like to take this offline.",
      replies: [
        [
          "How was your stay?",
          "peptide",
          "I can only speak for part of the group.",
        ],
        ["Did you complain?", "peptide", "They asked me to keep it short."],
      ],
    },
    mhc: {
      line: "Table for two at the B-cell surface.",
      aside: "The waiter brings one menu and two forks.",
      replies: [
        [
          "Lovely view.",
          "peptide",
          "You can see the helper T cell from here. It’s looking right at us.",
        ],
        [
          "Separate bills?",
          "tcell",
          "Together, please. That’s how I recognise them.",
        ],
      ],
    },
  },
  {
    title: "It’s complicated",
    prop: "hearts",
    antigen: {
      line: "My bio says ‘well put together’.",
      aside: "Protein has been typing for eleven minutes.",
      replies: [
        [
          "Add a photo.",
          "antigen",
          "Which side? I’ve got a lot going on structurally.",
        ],
        [
          "Any red flags?",
          "antigen",
          "Someone just messaged ‘I can change you’.",
        ],
      ],
    },
    bcell: {
      line: "I have a very specific type.",
      aside: "Our writers spend an hour polishing ‘hey’. B cell sends ‘hi’.",
      replies: [
        [
          "Tall? Funny?",
          "bcell",
          "A particular patch on a folded protein. Funny’s a bonus.",
        ],
        [
          "Bit superficial.",
          "bcell",
          "At first. Then I take the whole protein in.",
        ],
      ],
    },
    peptide: {
      line: "My ex says I’m a fraction of who I was.",
      aside: "Peptide crops the old profile picture.",
      replies: [
        [
          "How are you holding up?",
          "peptide",
          "MHC II is doing most of the holding.",
        ],
        [
          "Updated your profile?",
          "peptide",
          "Yes. Apparently the full-length photo was misleading.",
        ],
      ],
    },
    mhc: {
      line: "Relationship status? It’s a complex.",
      aside: "Peptide and MHC II now share an account.",
      replies: [
        ["Hard launch?", "mhc", "We’re literally on display at the surface."],
        ["You two look familiar.", "tcell", "That’s my line."],
      ],
    },
  },
  {
    title: "The awards show",
    prop: "crown",
    antigen: {
      line: "I’ve been nominated for Best Fold.",
      aside: "The origami delegation looks nervous.",
      replies: [
        [
          "Who’s the competition?",
          "antigen",
          "A fitted sheet. I like my chances.",
        ],
        [
          "Speech ready?",
          "antigen",
          "I’d like to thank my amino acids. In order.",
        ],
      ],
    },
    bcell: {
      line: "And the award for Best Capture goes to…",
      aside: "B cell pretends to be surprised.",
      replies: [
        [
          "The photographer?",
          "bcell",
          "They only got the surface. I got the entire protein.",
        ],
        [
          "Open the envelope!",
          "bcell",
          "My receptor! I’d hug it, but it’s already part of me.",
        ],
      ],
    },
    peptide: {
      line: "I made the shortlist.",
      aside: "The microphone is lowered. And lowered.",
      replies: [
        ["Was it a tough cut?", "peptide", "You have no idea."],
        [
          "What’s your category?",
          "peptide",
          "Best Adapted Screenplay. Based on a much longer work.",
        ],
      ],
    },
    mhc: {
      line: "I’d like to thank everyone who got me here.",
      aside: "Our writers thank the orchestra. The orchestra plays them off.",
      replies: [
        [
          "Keep it brief.",
          "mhc",
          "I brought a short peptide for exactly this reason.",
        ],
        ["A word from the protein?", "peptide", "Hi."],
      ],
    },
  },
] as const satisfies readonly Script[];
