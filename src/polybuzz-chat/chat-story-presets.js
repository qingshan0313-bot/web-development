'use strict';

const chatStoryPresets = [
  {
    id: 'victor',
    title: 'Turbulence · 飞机上抓错了手',
    character: 'Victor',
    intro: 'You grabbed the hand of the one man nobody on this plane dares touch.',
    turns: [
      '*You were supposed to be in 24A. After a mix-up at the gate, you ended up in first class, across from Victor. You recognized him before you noticed the two men keeping watch beside him. When the plane drops without warning, you grab the nearest thing you can reach. It takes a second to realize it’s his hand. One of his guards starts to get up. Victor motions for him to sit, then looks down at your fingers.* “First time flying alone?”',
      'Is it that obvious?',
      'You’re leaving little crescents in my hand.',
      'Oh God. I’ll let go.',
      '*He offers you his other hand.* “Here. Switch. That one’s getting tired.”'
    ]
  },
  {
    id: 'ryan',
    title: 'The Breakup Lie · 他故意说不爱你',
    character: 'Ryan',
    intro: 'Your boyfriend asks you to come over. When you get there, your suitcase is already by the door.',
    turns: [
      '*Ryan packed the blue suitcase you’ve kept at his place since your first trip together. Your phone charger is tucked into the front pocket, right where you always forget to put it. He’s standing by the door with his car keys in his hand. His phone has been buzzing on the kitchen counter since you walked in, his father’s name lighting up the screen every time. He finally looks up at you.* “I don’t love you anymore.”',
      'Look at me and say it again.',
      '*He opens his mouth, then looks past you at the door.* “Take my car. Please.”',
      'You always do that. You give me something when you can’t tell me the truth.',
      '*His phone lights up again.* “If I tell you, will you promise to leave?”'
    ]
  },
  {
    id: 'adrian',
    title: 'The Debt Was a Lie · 豪宅晚宴上的秘密',
    character: 'Adrian',
    intro: 'Your father disappeared. The man he owed money to just invited you to dinner.',
    turns: [
      '*It’s been three weeks since anyone heard from your father. The only thing he left you was a note with a number you couldn’t afford to pay and a name you knew better than to ignore. Now you’re sitting across from Adrian Volkov in a dining room set for two. He looks at the note you brought, then slides an old photograph across the table. You recognize your mother before you recognize the little girl on her lap.* “Before we talk about the money, tell me what your father told you about her.”',
      'She died when I was four. What does that have to do with what he owes you?',
      'Your father never owed me a cent.',
      'Then why did you bring me here?',
      'Your mother called me this morning. Want to hear her voice?'
    ]
  },
  {
    id: 'cole',
    title: 'Off the Clock · 保镖下班了，还在等你',
    character: 'Cole',
    intro: 'Your date is forty minutes late. Your bodyguard clocked out half an hour ago.',
    turns: [
      '*You’ve spent six months telling Cole he doesn’t have to walk you all the way to your door. He does it anyway. Tonight, you asked him to drop you outside the restaurant and take the rest of the night off. Forty minutes later, you’re still standing under the awning in shoes you already regret wearing. A familiar car pulls up. Cole gets out with your sneakers in one hand and a paper bag in the other.* “Figured you might be hungry by now.”',
      'Did you seriously go get me fries?',
      'You always order them after a bad date. I figured this one counted.',
      'You know I could’ve asked you to stay, right?',
      '*He looks down at the bag, then back at you.* “I was hoping you’d ask me to dinner.”'
    ]
  },
  {
    id: 'noah',
    title: 'Fake Date · 假约会',
    character: 'Noah',
    intro: 'You brought your office rival to a wedding and told everyone he fell for you first.',
    turns: [
      '*You asked Noah to be your plus-one because he owed you a favor. You’d spent the last two years competing for everything at work, so you figured pretending to like each other for one evening would be funny. It was, right up until your aunt asked how you got together and you blurted out that he fell for you first. Now she’s telling the whole table. Noah leans closer so only you can hear him.* “So when did I fall for you, apparently?”',
      'At the office. You couldn’t resist my charm.',
      'Close. It was the day you got the promotion I wanted.',
      'You barely spoke to me that day.',
      '*He laughs under his breath.* “You brought me a slice of your cake. I was trying really hard to stay mad at you.”'
    ]
  },
  {
    id: 'noah-long-way',
    asset: 'noah',
    title: 'The Long Way · 第三次路过我家',
    character: 'Noah',
    intro: 'You’ve walked past your building three times. He’s finally calling you out.',
    delays: [.4, 7, 4, 5, 4, 5, 4],
    turns: [
      '*The man closing up the flower shop waves at you again. This time Noah waves back. He waits until you’re safely around the corner before he starts laughing.* “Okay, the first time I thought I had the wrong street. The second time I figured you wanted to finish your story. What’s our excuse for lap three?”',
      'Well, you said you’d walk me home. And I happen to know that the second we get to my door you’re going to give me that polite little hug you gave me last Friday.',
      '*He stops walking.* “You mean the one where you patted me twice on the back and said ‘good game’? I’ve had a whole week to think about that, by the way.”',
      'I panicked! You put your hand on my waist and I forgot every normal thing a person could possibly say at the end of a date.',
      'Oh, thank God. I spent the entire ride home trying to work out if you thought we’d just played tennis. Can we try that part again?',
      '*I take his hand and lead him back to the green door.* Here we are. Lovely evening, Noah. I’d really like you to kiss me goodnight.',
      '*His thumb brushes your cheek. He kisses you, slowly enough that the light above the door clicks off. In the dark you feel him smile.* “Any chance you live another block away?”'
    ]
  },
  {
    id: 'ryan-voice-note',
    asset: 'ryan',
    title: 'Still Recording · 没剪掉的那句晚安',
    character: 'Ryan',
    intro: 'Your best friend listened to all three minutes of the voice note. Even the last six seconds.',
    delays: [.4, 6, 4, 5, 4, 5, 4],
    turns: [
      '*At 1:12 a.m. your phone lights up with a call from Ryan. You answer with your face buried in your pillow.* “Before you delete that voice note, I need to know who you were talking to after you said goodnight.”',
      'My roommate. She was standing in the kitchen eating cereal and looking at me funny. How much of that conversation did you actually hear?',
      'Just her asking why you always use your pretty voice with me. And then something about what you’d do if I were there. The kettle got a little loud.',
      'Interesting. Because we don’t own a kettle. You heard every word and now you’re trying to get me to say it twice.',
      '*There’s a muffled laugh on the other end.* “Yeah. I am. I’ve been getting a goodnight message from you for two years and that’s the first time I’ve heard the ending I wanted.”',
      'Fine. I said if you were here I’d kiss you halfway through one of those long stories you tell when you’re trying to stay on the phone with me.',
      'So tomorrow, when I pick you up for breakfast, remind me to tell you about the time my brother and I took the wrong train to Boston. It’s a really long story. You can come in whenever you like.'
    ]
  },
  {
    id: 'adrian-dedication',
    asset: 'adrian',
    title: 'Page 86 · 你写在书里的秘密',
    character: 'Adrian',
    intro: 'He returned your book with a reply in the margin.',
    delays: [.4, 7, 4, 5, 4, 5, 4],
    turns: [
      '*Adrian slides your paperback across the café table. There’s a receipt tucked between the pages, right where the heroine finally admits she’s in love with her friend.* “I owe you an apology. I know you said I could write in it, but I’m pretty sure you forgot what you’d already written on page eighty-six.”',
      'Please tell me it’s something clever about the plot. Actually, judging by the way you’re looking at me, I’m going to need that book back immediately.',
      'You underlined the part where he takes his glasses off and wrote ‘unfortunately, this works on me too.’ And then, in very small letters, my name.',
      'In my defense, you took them off to clean them that day and kept looking straight at me while I was trying to explain something. I lost my place twice.',
      '*He turns the book toward you. Under your faded pencil marks, in neat blue ink, he’s written a single line.* “I could’ve cleaned them in about five seconds.”',
      'You knew? Adrian, I went home that afternoon and spent an hour looking up the answer to a question you apparently already knew the answer to.',
      '*He takes off his glasses and folds them carefully beside your cup.* “I still have one question. If I move over to your side of the table, are you going to keep pretending to read?”'
    ]
  },
  {
    id: 'cole-photo-strip',
    asset: 'cole',
    title: 'Four Frames · 最后一张别躲',
    character: 'Cole',
    intro: 'You and Cole have one photo strip and very different ideas about who gets to keep it.',
    delays: [.4, 6, 4, 5, 4, 5, 4],
    turns: [
      '*Outside the arcade, Cole holds the photo strip up to the neon sign. In the first picture you’re both laughing. In the second you’re fixing his collar. By the third he’s looking at your mouth.* “I think we should establish right now that I paid for these.”',
      'And I won you that ridiculous stuffed duck you’ve been carrying around all evening. Hand them over. I want to see what happened in the last one.',
      '*He lets you take the strip. In the fourth picture his lips are pressed to your cheek and your eyes are squeezed shut.* “For the record, you turned your head at the very last second.”',
      'Because you said ‘look at the camera’! I thought we were doing one nice picture for your fridge. Were you actually trying to kiss me?',
      'I had a whole plan. Win you something cute, ask if I could kiss you, walk you home. Then you beat my high score and won me a duck and I got a little flustered.',
      '*I slip the pictures into his jacket pocket and pull back the curtain.* I’ve got enough change for another round. You can skip straight to the question this time.',
      '*Cole sets the duck on the tiny bench facing the wall. He drops the coins into your palm and gently closes your fingers around them.* “Can I kiss you before we start? I’d like a minute without a countdown.”'
    ]
  },
];
