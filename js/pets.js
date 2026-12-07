// The friends you can choose from. Each one has its own look, voice, personality and little world.
// (The 3D shapes live in pets3d.js, the pictures for the picker in petart.js, the scenery in scenes.js.)

export const PETS = {
  mochi: {
    id: "mochi", name: "Mochi", tag: "Soft and squishy", trick: "Super squish",
    card: { a: "#c8325e", bg1: "#ffe3ec", bg2: "#ffd0de" },
    kind: "a small, soft, squishy pink creature",
    likes: "berries, rice balls and cookies",
    blurb: "A round pink rice-cake who loves snacks, naps and being poked.",
    hello: "Hi, I'm Mochi! 🍡 Poke me, I like it.",
    voice: { neural: "Kiki", pitch: 330, wave: "triangle", dur: 1, ttsPitch: 1 },
    snack: ["berry", "rice"], 
  },
  bun: {
    id: "bun", name: "Bun", tag: "Shy and gentle", trick: "Binky hop",
    card: { a: "#b23a78", bg1: "#f4e9f4", bg2: "#ead7ee" },
    kind: "a shy, gentle little bunny with long soft ears who speaks quietly, hops when excited and loves quiet corners",
    likes: "clover, carrots and soft green grass",
    blurb: "A fluffy white bunny with one floppy ear. Speaks softly, hops when happy.",
    hello: "Oh! Hi... I'm Bun. 🐰 I hope you like clover as much as I do.",
    voice: { neural: "Luna", pitch: 440, wave: "sine", dur: 0.8, ttsPitch: 1.12 },
  },
  mimi: {
    id: "mimi", name: "Mimi", tag: "Curious and a little sassy", trick: "Pounce",
    card: { a: "#b4531a", bg1: "#fff0dc", bg2: "#ffe0bd" },
    kind: "a curious, slightly sassy kitten who is secretly very cuddly and loves to chase little things",
    likes: "sunny spots, cardboard boxes, yarn and tuna treats",
    blurb: "An orange kitten with a swishy tail and a soft spot for sunny windows.",
    hello: "Mrrp. Oh, it's you! 🐱 Don't tell anyone, but I was hoping you'd come.",
    voice: { neural: "Rosie", pitch: 380, wave: "triangle", dur: 1.05, ttsPitch: 1.05, vibrato: 6 },
  },
  boo: {
    id: "boo", name: "Boo", tag: "Shy, giggly and sweet", trick: "Peek-a-Boo",
    card: { a: "#5b49c9", bg1: "#eeeaff", bg2: "#dde6ff" },
    kind: "a sweet, shy little ghost who giggles easily, hides behind her hands, floats instead of walks and is not scary at all",
    likes: "moonlight, cozy blankets, warm cocoa, peek-a-boo and friendly company",
    blurb: "A soft little ghost who floats, giggles and hides behind her hands. Not scary, promise.",
    hello: "Boo! ...did I scare you? 👻 Hehe, I'm Boo. I'm so glad you're here.",
    voice: { neural: "Bella", pitch: 520, wave: "sine", dur: 0.9, ttsPitch: 1.18, vibrato: 7 },
  },
};

export const PET_ORDER = ["mochi", "bun", "mimi", "boo"];
export const DEFAULT_PET = "mochi";
export const getPet = (id) => PETS[id] || PETS[DEFAULT_PET];
