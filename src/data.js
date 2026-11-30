/* Writers Room — reference data: formats, story structures, element rules and craft guides. */

/* Element types. key: code stored on each block */
const EL = {
  h: { name: 'Scene Heading', short: 'Scene', caps: true },
  a: { name: 'Action', short: 'Action' },
  c: { name: 'Character', short: 'Char', caps: true },
  p: { name: 'Parenthetical', short: '( )' },
  d: { name: 'Dialogue', short: 'Dialog' },
  t: { name: 'Transition', short: 'Trans', caps: true },
  s: { name: 'Shot', short: 'Shot', caps: true },
  b: { name: 'Act / Section', short: 'Act', caps: true },
  n: { name: 'Note (not printed)', short: 'Note' }
};
const EL_ORDER = ['h', 'a', 'c', 'p', 'd', 't', 's', 'b', 'n'];
/* What Enter makes next, and what Tab turns the current line into */
const NEXT_ENTER = { h: 'a', a: 'a', c: 'd', p: 'd', d: 'c', t: 'h', s: 'a', b: 'h', n: 'a' };
const NEXT_TAB = { a: 'c', c: 't', t: 'h', h: 'a', d: 'p', p: 'd', s: 'a', b: 'h', n: 'a' };

const TRANSITIONS = ['CUT TO:', 'SMASH CUT TO:', 'MATCH CUT TO:', 'DISSOLVE TO:', 'FADE OUT.', 'FADE IN:', 'FADE TO BLACK.', 'BACK TO SCENE', 'INTERCUT WITH:', 'FLASHBACK TO:', 'END FLASHBACK'];
const TIMES = ['DAY', 'NIGHT', 'CONTINUOUS', 'LATER', 'MOMENTS LATER', 'MORNING', 'EVENING', 'SAME TIME', 'FLASHBACK'];
const EXTENSIONS = ['(V.O.)', '(O.S.)', '(O.C.)', "(CONT'D)", '(ON PHONE)', '(SINGING)'];
const ROLES = ['Protagonist', 'Antagonist', 'Deuteragonist', 'Love interest', 'Mentor', 'Sidekick / best friend', 'Comic relief', 'Family member', 'Rival', 'Recurring guest', 'Supporting', 'Minor'];

/* Formats. pages: [min, max] a finished draft usually lands in. */
const FORMATS = {
  film: {
    name: 'Feature Film', kind: 'film', pages: [90, 120], target: 105,
    blurb: '90–120 pages. One page is roughly one minute on screen.',
    structures: ['stc', 'three', 'hero', 'circle'],
    template: [['t', 'FADE IN:'], ['h', ''], ['a', '']]
  },
  short: {
    name: 'Short Film', kind: 'film', pages: [5, 15], target: 10,
    blurb: '5–15 pages. One idea, one turn, out fast.',
    structures: ['three', 'circle'],
    template: [['t', 'FADE IN:'], ['h', ''], ['a', '']]
  },
  anim: {
    name: 'Animated Comedy (half hour)', kind: 'tv', pages: [38, 50], target: 44,
    blurb: 'In the spirit of Family Guy, The Simpsons, Bob\'s Burgers: cold open, three acts, tag. Animated scripts run long because of visual gags.',
    structures: ['anim', 'circle', 'sitcom'],
    template: [['b', 'COLD OPEN'], ['h', ''], ['a', ''], ['b', 'ACT ONE'], ['h', ''], ['a', ''], ['b', 'ACT TWO'], ['h', ''], ['a', ''], ['b', 'ACT THREE'], ['h', ''], ['a', ''], ['b', 'TAG'], ['h', ''], ['a', '']]
  },
  single: {
    name: 'Single-Camera Comedy (half hour)', kind: 'tv', pages: [28, 36], target: 32,
    blurb: 'Shot like a film, no studio audience. Think The Office or Abbott Elementary.',
    structures: ['sitcom', 'circle'],
    template: [['b', 'COLD OPEN'], ['h', ''], ['a', ''], ['b', 'ACT ONE'], ['h', ''], ['a', ''], ['b', 'ACT TWO'], ['h', ''], ['a', ''], ['b', 'TAG'], ['h', ''], ['a', '']]
  },
  multi: {
    name: 'Multi-Camera Sitcom', kind: 'tv', pages: [45, 55], target: 50, multi: true,
    blurb: 'Studio audience, few sets, dialogue double-spaced so the page count runs high.',
    structures: ['sitcom', 'circle'],
    template: [['b', 'COLD OPEN'], ['h', ''], ['a', ''], ['b', 'ACT ONE'], ['h', ''], ['a', ''], ['b', 'ACT TWO'], ['h', ''], ['a', ''], ['b', 'TAG'], ['h', ''], ['a', '']]
  },
  drama: {
    name: 'One-Hour Drama', kind: 'tv', pages: [52, 65], target: 58,
    blurb: 'Teaser plus five acts, each act ending on a hook to beat the commercial break.',
    structures: ['drama', 'circle', 'three'],
    template: [['b', 'TEASER'], ['h', ''], ['a', ''], ['b', 'ACT ONE'], ['h', ''], ['a', ''], ['b', 'ACT TWO'], ['h', ''], ['a', ''], ['b', 'ACT THREE'], ['h', ''], ['a', ''], ['b', 'ACT FOUR'], ['h', ''], ['a', ''], ['b', 'ACT FIVE'], ['h', ''], ['a', '']]
  }
};
const SECTION_LABELS = ['COLD OPEN', 'TEASER', 'ACT ONE', 'END OF ACT ONE', 'ACT TWO', 'END OF ACT TWO', 'ACT THREE', 'END OF ACT THREE', 'ACT FOUR', 'END OF ACT FOUR', 'ACT FIVE', 'END OF ACT FIVE', 'TAG', 'END OF SHOW'];

/* Story structures. at: where the beat lands, as a share of the running time. */
const STRUCTURES = {
  stc: {
    name: 'Save the Cat (15 beats)', stories: ['A story', 'B story'],
    beats: [
      ['open', 'Opening Image', 0, 'A snapshot of the hero\'s world and problem before anything changes. It should mirror the Final Image.', 'What single picture shows who your hero is at the start?'],
      ['theme', 'Theme Stated', .05, 'Someone (rarely the hero) hints at the lesson the hero will have to learn. The hero doesn\'t get it yet.', 'What does your hero need to learn, and who could say it to them in passing?'],
      ['setup', 'Set-Up', .06, 'Show the hero\'s ordinary life, flaws, and the people and places that matter. Plant everything you\'ll pay off.', 'What is broken in your hero\'s life that they don\'t see?'],
      ['catalyst', 'Catalyst', .11, 'The event that knocks life off course: the call, the death, the letter, the meet-cute.', 'What happens TO your hero that they can\'t ignore?'],
      ['debate', 'Debate', .13, 'The hero resists or doubts. Should I go? Can I do this? It shows the stakes.', 'What makes saying yes scary?'],
      ['b2', 'Break into Two', .23, 'The hero CHOOSES to enter the new world or take on the goal. It must be an active decision.', 'What decision launches Act Two?'],
      ['bstory', 'B Story', .27, 'A new relationship (love interest, mentor, rival) that carries the theme and helps the hero change.', 'Who will teach your hero the theme?'],
      ['fun', 'Fun and Games', .30, 'The promise of the premise: the scenes from the trailer. The hero explores the new world.', 'What are the set pieces people bought a ticket to see?'],
      ['mid', 'Midpoint', .50, 'A false victory or false defeat. Stakes rise, the clock may start, and the hero shifts from wants to needs.', 'What twist at the middle raises the stakes?'],
      ['bad', 'Bad Guys Close In', .55, 'Outside pressure tightens while inside doubts and team conflict tear things apart.', 'How does everything start going wrong?'],
      ['lost', 'All Is Lost', .68, 'The lowest point. Often a "whiff of death": something or someone is lost.', 'What does your hero lose?'],
      ['dark', 'Dark Night of the Soul', .70, 'The hero wallows, then finally understands the theme.', 'What realization pulls them out?'],
      ['b3', 'Break into Three', .77, 'A and B stories meet: the lesson gives the hero the solution.', 'How does what they learned give them a new plan?'],
      ['finale', 'Finale', .80, 'The hero executes the plan, proves they\'ve changed, and defeats the problem.', 'How does the changed hero win (or lose meaningfully)?'],
      ['final', 'Final Image', .99, 'The opposite of the Opening Image: proof that change happened.', 'What picture shows how far they\'ve come?']
    ]
  },
  three: {
    name: 'Three-Act Structure', stories: ['Main plot', 'Subplot'],
    beats: [
      ['setup', 'Setup', 0, 'Establish the hero, their world, what they want and what is missing.', 'Who is the hero and what do they want?'],
      ['inciting', 'Inciting Incident', .12, 'The event that starts the story and poses the central question.', 'What question will the climax answer?'],
      ['pp1', 'Plot Point One', .25, 'The hero commits to the goal; no going back. End of Act One.', 'What locks your hero in?'],
      ['pinch1', 'First Pinch', .37, 'A reminder of the antagonist\'s power. The opposition pushes back.', 'How does the opposition show its strength?'],
      ['mid', 'Midpoint', .50, 'A reversal or revelation that changes the hero from reactive to proactive.', 'What changes everything at the middle?'],
      ['pinch2', 'Second Pinch', .62, 'The opposition strikes harder; the cost of failure becomes clear.', 'What does failure now cost?'],
      ['pp2', 'Plot Point Two / Crisis', .75, 'The lowest point and the final piece of information. End of Act Two.', 'What forces the final confrontation?'],
      ['climax', 'Climax', .88, 'The final confrontation answers the central question.', 'How is the question answered?'],
      ['res', 'Resolution', .97, 'The new normal. Show the result of the change.', 'What does life look like now?']
    ]
  },
  hero: {
    name: 'Hero\'s Journey (12 stages)', stories: ['Journey', 'Relationship'],
    beats: [
      ['ord', 'Ordinary World', 0, 'The hero at home, limited in some way.', 'What is ordinary life and what is lacking?'],
      ['call', 'Call to Adventure', .08, 'A challenge or opportunity appears.', 'What calls them away?'],
      ['refusal', 'Refusal of the Call', .12, 'Fear or duty makes them hesitate.', 'Why do they say no at first?'],
      ['mentor', 'Meeting the Mentor', .17, 'Someone gives advice, a gift, or confidence.', 'Who prepares them?'],
      ['thresh', 'Crossing the Threshold', .25, 'The hero commits and enters the special world.', 'What is the moment of no return?'],
      ['tests', 'Tests, Allies, Enemies', .30, 'The hero learns the rules of the new world.', 'Who helps and who hinders?'],
      ['approach', 'Approach to the Inmost Cave', .45, 'Preparing for the big ordeal.', 'What is the plan and what are they afraid of?'],
      ['ordeal', 'The Ordeal', .55, 'A life-or-death crisis; a symbolic death and rebirth.', 'What nearly destroys them?'],
      ['reward', 'Reward', .65, 'They seize the sword: knowledge, an object, reconciliation.', 'What do they win?'],
      ['road', 'The Road Back', .75, 'Consequences chase them; a push to return home.', 'What chases them back?'],
      ['resur', 'Resurrection', .88, 'The final test where everything learned is used.', 'How do they prove they changed?'],
      ['elixir', 'Return with the Elixir', .97, 'The hero comes home transformed with something to share.', 'What do they bring back?']
    ]
  },
  circle: {
    name: 'Story Circle (8 steps)', stories: ['A story', 'B story', 'C story / runner'],
    beats: [
      ['you', '1. You', 0, 'A character in a zone of comfort.', 'Who are we following and where are they comfortable?'],
      ['need', '2. Need', .12, 'But they want something.', 'What do they want right now?'],
      ['go', '3. Go', .25, 'They enter an unfamiliar situation.', 'Where does the want take them?'],
      ['search', '4. Search', .37, 'They adapt to it, struggling.', 'What do they try, and how does it go wrong?'],
      ['find', '5. Find', .50, 'They get what they wanted.', 'How do they get it?'],
      ['take', '6. Take', .62, 'They pay a heavy price for it.', 'What does getting it cost?'],
      ['return', '7. Return', .75, 'They return to their familiar situation.', 'How do they get back to normal?'],
      ['change', '8. Change', .88, 'Having changed (or, in a sitcom, having learned and reset).', 'What is different, or what did they learn before the reset?']
    ]
  },
  anim: {
    name: 'Animated Comedy Episode', stories: ['A story', 'B story', 'C story / runner'],
    beats: [
      ['cold', 'Cold Open', 0, 'A quick self-contained gag or a hook into the A story. Get a laugh in the first 10 seconds.', 'What is the funniest thing that can happen before the title?'],
      ['asetup', 'A-Story Setup', .06, 'The main character gets a want, a scheme or a problem. The premise in one clear line.', 'What does the lead want this week, in one sentence?'],
      ['bsetup', 'B-Story Setup', .14, 'Hand the other family members or friends their own small story. It often comments on the A story\'s theme.', 'What are the other characters up to?'],
      ['act1', 'Act One Out', .30, 'A turn that makes things bigger or stranger. End on a laugh or a "uh oh".', 'What surprise makes the audience come back after the break?'],
      ['escalate', 'Escalation', .40, 'Heighten. Each scene should be bigger, weirder, more committed than the last. Room for cutaways and set pieces.', 'How does the scheme spiral? What would only work in animation?'],
      ['act2', 'Act Two Out', .65, 'The worst point, or the biggest twist. The lead has made everything as bad as it can get.', 'How can the lead make it even worse?'],
      ['collide', 'Stories Collide', .78, 'The A and B stories crash together for the climax.', 'How do the A and B stories smash into each other?'],
      ['reset', 'Resolution / Reset', .90, 'A heartfelt beat or a lesson (often undercut by a joke), then the status quo is restored.', 'What is the heart moment, and how do you undercut it?'],
      ['tag', 'Tag', .97, 'A final button: a callback, a runner paid off, or one last absurd image.', 'What callback can you end on?']
    ]
  },
  sitcom: {
    name: 'Half-Hour Sitcom', stories: ['A story', 'B story', 'C story / runner'],
    beats: [
      ['cold', 'Cold Open', 0, 'A runner, a character moment or a hook. Short.', 'What quick bit shows the characters at their funniest?'],
      ['setup', 'A & B Setup', .08, 'Launch the A story (the lead\'s problem) and the B story.', 'What do the lead and the supporting cast want this week?'],
      ['comp', 'Complication', .25, 'The plan meets an obstacle; a lie or misunderstanding starts to grow.', 'What goes wrong first?'],
      ['act1', 'Act One Break', .45, 'The big turn at the middle of the episode.', 'What makes the problem impossible to escape?'],
      ['spiral', 'Spiral', .55, 'Attempts to fix it make it worse. Pay off setups.', 'How does fixing it make it worse?'],
      ['climax', 'Climax', .80, 'Everything is exposed. The confrontation or the reveal.', 'When does it all come out?'],
      ['res', 'Resolution', .90, 'Relationships repaired; small lesson.', 'What is the small human truth?'],
      ['tag', 'Tag', .97, 'Closing joke, often a B or C story button.', 'What is the last laugh?']
    ]
  },
  drama: {
    name: 'One-Hour Drama', stories: ['A story', 'B story', 'C story'],
    beats: [
      ['teaser', 'Teaser', 0, 'Hook the audience: a mystery, a crime, a question.', 'What question makes us stay through the titles?'],
      ['act1', 'Act One Out', .20, 'The case or problem is defined and the stakes appear.', 'What is the problem and why does it matter to our lead?'],
      ['act2', 'Act Two Out', .40, 'A complication or a wrong theory.', 'What sends the lead the wrong way?'],
      ['act3', 'Act Three Out (Midpoint)', .58, 'The big reversal: what we believed was wrong.', 'What twist turns it all around?'],
      ['act4', 'Act Four Out', .78, 'The lowest point or a cliffhanger. Personal stakes collide with the case.', 'What is the worst that could happen, and does it?'],
      ['act5', 'Act Five', .90, 'Resolution of the episode, and a hook for the next one.', 'How is it solved, and what thread is left hanging?']
    ]
  }
};

/* Craft guides shown in the Coach tab. Each: [title, tags, paragraphs or bullet lists] */
const GUIDES = [
  ['Write a logline', 'all', [
    'A logline is your whole story in one sentence. If you can\'t write it, the story isn\'t clear yet.',
    'Formula: When [inciting incident], a [specific, flawed hero] must [goal] before [stakes / ticking clock].',
    ['Make the hero specific: "a burned-out ER nurse" beats "a woman".', 'Put the irony up front: the hero is the worst person for this job.', 'Name the opposition or obstacle.', 'Keep it under about 35 words.'],
    'TV episode version: "When [lead] [does the dumb or desperate thing], [it spirals into ...], while [B-story character] [B story]."'
  ]],
  ['Screenplay format essentials', 'all', [
    'Format is invisible when it\'s right and screams "amateur" when it\'s wrong. The app handles margins; you handle the choices.',
    ['Scene headings: INT. or EXT., the place, then a time like DAY or NIGHT. "INT. PICKETT KITCHEN - NIGHT".', 'Action is present tense and short: three or four lines per paragraph at most.', 'Put a character\'s name in CAPS the first time they appear in action, with an age and a quick vivid description.', 'Parentheticals are for how a line is said only when it\'s not obvious. Use them rarely.', 'Avoid camera directions (ANGLE ON, PAN, CLOSE ON) in a spec script unless the shot is the joke or the point.', 'Write what we can see and hear. "She remembers her father" can\'t be filmed.', 'Modern spec scripts drop most CUT TO: lines; a new scene heading already means a cut.']
  ]],
  ['Structure and page targets', 'all', [
    'Structure is where the turns land. In a feature: inciting incident around page 10–12, Act One ends around 25, midpoint around 55, Act Two ends around 85–90, climax after that.',
    'In TV, structure is built around act breaks. Every act should end on a turn, a question or a laugh that pulls the audience past the commercial.',
    'Use the Outline tab: link scenes to beats and the Coach will tell you if a beat lands too early or late.'
  ]],
  ['Build a great scene', 'all', [
    ['Enter late, leave early. Start as close to the conflict as you can and cut out before the scene goes slack.', 'Every scene needs a goal, an obstacle and a turn. Someone wants something, someone or something is in the way, and by the end things are different.', 'Something must change: a value flips (safe to danger, love to suspicion, winning to losing).', 'If a scene could be cut without the story losing anything, cut it or combine it.', 'End scenes on a question, a reveal, a laugh or a decision.']
  ]],
  ['Dialogue that sounds alive', 'all', [
    ['Subtext: people rarely say exactly what they mean. Let them argue about the dishes when they\'re really arguing about the marriage.', 'Give every character a distinct voice. Cover the names: can you tell who\'s talking?', 'Cut greetings, small talk and names in address ("Well, John...").', 'Keep speeches short. Big monologues need to earn their length.', 'Read it out loud. If you trip, the actor will too.', 'Avoid "as you know" dialogue that explains things both characters already know.']
  ]],
  ['Characters people remember', 'all', [
    ['Want vs need: the want is the goal they chase; the need is what they actually lack. Good stories put them in conflict.', 'Give them a flaw or wound that makes the plot hard for them specifically.', 'Active heroes make choices. If things only happen to your hero, the story stalls.', 'Introduce them with an action that shows who they are, not a list of traits.', 'In comedy, a character is a joke engine: a clear point of view the audience can predict, so you can surprise them with how far it goes.']
  ]],
  ['Writing adult animated comedy', 'tv', [
    'Shows like Family Guy, The Simpsons, Bob\'s Burgers, American Dad and Futurama write long, joke-dense scripts. Animation lets you do anything, so the only limit is what\'s funny.',
    ['Jokes per page: aim for at least three laughs a page. Do a "punch-up" pass where every line is asked: can this be funnier?', 'Cutaways and non sequiturs: a quick jump to an unrelated gag ("This is worse than the time I..."). Keep them short and specific. They work best when they top the scene they interrupt.', 'Heart: the best episodes have one sincere moment, usually in Act Three, and many undercut it with a joke right after.', 'The family is the engine: each member has a predictable point of view. Bob is weary and decent, Homer is impulsive, Peter is selfish and stupid. Invent yours just as clearly.', 'Visual gags that only animation can do: physics breaking, background signs, impossible transformations. Write them clearly in action.', 'Runners and callbacks: a joke that repeats and grows across the episode, paid off in the tag.', 'Reset: most sitcom episodes return to the status quo. The fun is how far things get before snapping back.', 'Act outs: end each act on the biggest laugh or the worst turn so far.']
  ]],
  ['A, B and C stories', 'tv', [
    'Most half-hours run an A story (the lead\'s main problem, about half the scenes), a B story (a second character\'s smaller problem) and sometimes a C story or runner (a quick recurring bit).',
    ['Give the B story a different character than the A.', 'Let the stories share a theme so they comment on each other.', 'Cut between them to control pace: when A gets heavy, cut to B for a laugh.', 'The best climaxes collide the stories: the B story solves or wrecks the A story.'],
    'Plan them side by side in the Outline tab: each beat has a box for each story.'
  ]],
  ['The comedy toolkit', 'tv', [
    ['Rule of three: set up a pattern twice, break it on the third.', 'Heightening: each beat of a bit escalates the one before.', 'Misdirection: lead the audience to expect one thing, deliver another.', 'Specificity: "a 2004 Kia Sedona with one working door" is funnier than "an old car".', 'Reversal: the expected power or status flips.', 'Callback: bring back an earlier joke in a new context.', 'Character-based jokes age better than topical references.', 'Put the funny word at the end of the line.']
  ]],
  ['Rewriting checklist', 'all', [
    ['Is the hero\'s goal clear by the end of Act One (or the first act break)?', 'Does every scene turn? Mark any that don\'t.', 'Is the antagonist (or obstacle) strong enough to make the hero struggle?', 'Do the midpoint and act breaks actually change the direction of the story?', 'Do setups pay off and payoffs have setups?', 'Can you cut 10% of the action lines without losing anything?', 'Read only one character\'s dialogue straight through: is their voice consistent?', 'Run the Script checkup in the Coach tab after each draft.']
  ]]
];

/* Words the checkup looks for */
const CAMERA_WORDS = /\b(ANGLE ON|CLOSE ON|CLOSE-UP|CLOSEUP|PAN (TO|ACROSS|UP|DOWN)|ZOOM|DOLLY|TRACKING SHOT|WE SEE|WE HEAR|CAMERA)\b/i;
const WEAK_VERBS = /\b(begins? to|starts? to|beginning to|starting to)\b/i;
