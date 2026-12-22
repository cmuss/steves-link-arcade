/* Shared Steve asset catalog, quotes, and rank definitions */
window.STEVE_DATA = {
  steves: [
    {
      id: "bike",
      name: "Bike Steve",
      short: "Bike",
      tagline: "No hands, all links",
      sprite: "assets/sprites/steve-bike.webp",
      rider: "assets/sprites/rider-bike.webp",
      scene: "assets/scenes/steve-bike.webp",
      quote: "Steered into a bush to hit 'Send' on that link.",
    },
    {
      id: "car",
      name: "Highway Steve",
      short: "Car",
      tagline: "Scrolling at 65 mph",
      sprite: "assets/sprites/steve-car.webp",
      rider: "assets/sprites/rider-car.webp",
      scene: "assets/scenes/steve-car.webp",
      quote: "Red light? Green light? Doesn't matter—new link dropped.",
    },
    {
      id: "shoes",
      name: "Shoe Store Steve",
      short: "Shoes",
      tagline: "Size 11 can wait",
      sprite: "assets/sprites/steve-shoes.webp",
      rider: "assets/sprites/rider-shoes.webp",
      scene: "assets/scenes/steve-shoes.webp",
      quote: "Sir, excuse me! Still waiting on that size 11.",
    },
    {
      id: "coach",
      name: "Coach Steve",
      short: "Coach",
      tagline: "Whistle? Maybe later.",
      sprite: "assets/sprites/steve-coach.webp",
      rider: "assets/sprites/rider-coach.webp",
      scene: "assets/scenes/steve-coach.webp",
      quote: "The runners finished two minutes ago. Steve is still typing.",
    },
    {
      id: "gym",
      name: "Cardio Steve",
      short: "Gym",
      tagline: "120 BPM texting",
      sprite: "assets/sprites/steve-gym.webp",
      rider: "assets/sprites/rider-gym.webp",
      scene: "assets/scenes/steve-gym.webp",
      quote: "Burned 4 calories. Sent 19 links.",
    },
    {
      id: "rug",
      name: "Cozy Rug Steve",
      short: "Rug",
      tagline: "Peak texting posture",
      sprite: "assets/sprites/steve-rug.webp",
      rider: "assets/sprites/rider-rug.webp",
      scene: "assets/scenes/steve-rug.webp",
      quote: "Feet kicking, zero regrets, thumbs at maximum velocity.",
    },
  ],

  heroSprite: "assets/sprites/steve-hero.webp",
  heroScene: "assets/scenes/steve-hero.webp",

  tickerMessages: [
    "Steve is typing a paragraph about a 12-minute video…",
    "Steve shared a link: 'Wait till you see 8:42!'",
    "Customer still waiting on that size 11…",
    "Steve sent 4 links in a row with zero context.",
    "11:47 PM — 'Did anyone watch the one I sent?'",
    "Breaking: Steve found another article while on the bike.",
    "Read by everyone at 9:14 PM.",
  ],

  muteSteveLines: [
    "watch this!!",
    "crazy link",
    "wait til 8:42",
    "did u see?",
    "hold on bike",
    "size 11?",
    "14m video",
    "read this",
    "forwarded!",
    "send to dad",
    "omg look",
    "new link!",
  ],

  muteGoldLines: [
    "ALL CAPS LINK!!",
    "MUST WATCH!!",
    "BREAKING NEWS",
    "TAP NOW!!",
  ],

  familyTexts: [
    { emoji: "🍝", label: "Dinner at 6?" },
    { emoji: "📍", label: "Where r u?" },
    { emoji: "🧊", label: "Bring ice!" },
    { emoji: "📞", label: "Mom called" },
    { emoji: "🎂", label: "Happy bday!" },
    { emoji: "🔑", label: "Got keys?" },
  ],

  ranks: [
    { min: 0, label: "Rank: Lurker" },
    { min: 250, label: "Rank: Left on Read" },
    { min: 700, label: "Rank: Silent Mode" },
    { min: 1400, label: "Rank: Notification Pro" },
    { min: 2400, label: "Rank: Group Chat Legend" },
    { min: 3800, label: "Rank: Certified Steve" },
  ],

  getSteve(id) {
    return this.steves.find((s) => s.id === id) || this.steves[0];
  },

  getRank(totalScore) {
    let current = this.ranks[0].label;
    for (const r of this.ranks) {
      if (totalScore >= r.min) current = r.label;
    }
    return current;
  },
};
