// What is on people's minds. Everybody here has a few matters of their own that they bring up with whoever is near, and some
// of them are asked about again days later. A line may begin with [mood] or [mood,hands]; without one the sentence decides.
// key, seasons it belongs to (0 spring … 3 winter, '' always), then the lines by turns; `later` is asked by the other one
// the next time they meet, `to` says who it is meant for.
const T = (key, when, ...lines) => { const more = typeof lines.at(-1) === 'object' ? lines.pop() : {}; return { key, when, lines, ...more }; };
export const THREADS = {
  kenjimori: [
    T('leak', '012', '[worry]The third paddy leaks at the corner again. I lie awake and hear it.', 'You hear a paddy from your bed?', '[sly]So would you, after thirty years.', { later: ['Did you find that leak of yours?', '[laugh]A mole. A whole family of them. We have come to an understanding.'] }),
    T('hat', '', 'My father wore this same hat for the harvest.', 'It looks it.', '[laugh]It has been mended so often that only the hole is original.'),
    T('hands', '3', '[think]In winter my hands do not know what to do with themselves.', 'Mine know. They hold a cup.', '[glad]Then teach them to mine.'),
  ],
  yukimori: [
    T('bees', '01', '[awe]The bees were so loud this morning that I took my hat off to them.', 'Did they notice?', '[sly]One of them came to look at it.'),
    T('letter', '', 'I keep every seed packet and write on the back what went wrong.', 'And what goes right?', '[calm]That goes in the soup.'),
    T('beans', '12', 'Tomi will not tell me which bean is the good one.', 'Ask while you are both shelling them.', '[think]That is not a bad idea at all.', { later: ['Did Tomi tell you about the bean?', '[glad]On the second bowl. It was the ugly one, of course.'] }),
  ],
  soramori: [
    T('frogs', '01', '[awe]There is a frog by the sluice that only sings when you walk away.', 'So how do you know it sings?', '[sly]I walk backwards.', { later: ['And your frog?', '[glad]I know its face now. It knows mine too, I think.'] }),
    T('raft', '012', 'Ren and I are planning a raft.', '[worry]Do your parents know about this raft?', '[sly]It is only a plan. Plans cannot sink.'),
    T('tracks', '3', '[tell,point]Fox prints behind the barn. They go in a straight line, like stitches.', 'You could sew the field shut.', '[laugh]I am going to follow them tomorrow!'),
  ],
  hanamori: [
    T('hens', '', '[sad]Madam Speckle will not sit next to Madam Brown anymore.', 'Did they quarrel?', 'About a worm. I saw all of it.', { later: ['Are your hens friends again?', '[glad]Yes! They found out they both hate the goat.'] }),
    T('tooth', '', '[glad,point]Look, this one wiggles!', '[awe]It does! Do not pull it before supper.', '[think]What if supper pulls it?'),
    T('petal', '0', '[glad]I caught nine petals before they touched the ground!', 'What does one do with nine petals?', '[calm]You let them finish.'),
  ],
  tomimori: [
    T('seed', '3', 'I sorted the bean seed again. Nine jars. Nine, always nine.', 'And if there were ten?', '[laugh]Then I have been eating somebody else’s.'),
    T('knees', '', 'My knees say the weather is about to change.', 'And are they right?', '[sly]One of them is.', { later: ['How are the weather knees?', '[laugh]They could not agree, so I sat down.'] }),
    T('mother', '012', 'My mother planted by the moon. I plant when my back allows it.', 'Which gives better beans?', '[sly]The moon never had to pick them.'),
  ],
  daichiono: [
    T('oak', '', '[tell]There is one oak up there I have walked past for six winters.', 'What is wrong with it?', '[calm]Nothing. That is why I walk past.'),
    T('stumps', '01', '[glad,size]The stumps we cut have shoots as long as my arm already.', 'They do not hold a grudge, trees.', '[calm]No. It is why I like the company.'),
    T('axe', '3', 'Jun ground my axe so well that I am afraid of it.', '[worry]Then use the other one.', '[laugh]The other one is afraid of the trees.'),
  ],
  meiono: [
    T('question', '', 'A pupil asked me today where the river goes at night.', 'What did you say?', '[think]I said we would have to go and see. Now I owe them an evening.', { later: ['Did you ever go to see where the river sleeps?', '[glad]We did, with lanterns. It turns out it does not.'] }),
    T('chalk', '', 'I found a drawing of myself on the blackboard. With a very large nose.', 'Was it a good likeness?', '[laugh]The nose had a talent behind it.'),
    T('books', '3', 'The school has more books on whales than on rice.', '[sly]The rice we can go and look at.', '[laugh]Exactly what I told the district.'),
  ],
  rikuono: [
    T('bus', '', '[glad]I know all the gears. First, second, and the one that growls.', 'Which one growls?', '[sly]Ben says none of them should.'),
    T('horn', '', 'If I drove the bus I would let everyone on for one frog.', 'What would you do with all those frogs?', '[calm]They would ride too.', { later: ['How is the frog bus?', '[glad]Fully booked!'] }),
    T('fish1', '012', '[size]I nearly caught one this big!', 'Your arms are not that long.', '[laugh]That is why it got away!'),
  ],
  genzohara: [
    T('steps', '', 'Eighty-eight steps to the pagoda. This morning I counted eighty-nine.', '[think]Did somebody add one?', '[sly]I sat down on it to think it over.', { later: ['How many steps was it today?', '[laugh]I have stopped counting. They have not.'] }),
    T('father', '', 'My father swept those steps with three brooms. I am on my eleventh.', 'You sweep harder.', '[calm]Or they make poorer brooms. I say nothing.'),
    T('radio', '3', 'The radio says it will be a mild winter.', 'And what do you say?', '[sly]I say the radio lives indoors.'),
  ],
  sachihara: [
    T('pickle', '', '[tell,up]The secret of the pickle is the stone on the lid, not the salt.', 'Which stone?', '[sly]Ah. That I tell only to people who bring a radish.', { later: ['I have been thinking about your pickle stone.', '[laugh]Everybody does. It is from the river, third bend. Now you know.'] }),
    T('letters', '3', 'I read old letters all evening. We used to be so polite.', 'We are still polite.', '[laugh]You should see what your grandmother wrote about mine.', { to: 'adult' }),
    T('genzo', '', 'After fifty-six years Genzo still asks whether the tea is hot.', 'And is it?', '[warm]It is the asking I would miss.', { not: 'genzohara' }),
  ],
  takumihara: [
    T('ducks', '01', '[tell]One duck has decided to lead me. I walk behind it now.', 'Does it know the way?', '[laugh]Better than I do. It even waits at the gate.', { later: ['Who is walking whom these days, you or the duck?', '[laugh]We have an arrangement. It gets the mornings.'] }),
    T('weeds', '1', 'They laughed when I brought the ducks. Now they ask to borrow them.', 'I never laughed.', '[sly]You smiled. Rather widely.', { to: 'adult' }),
    T('back', '', 'Whoever invented rice never had a back.', 'Or had a great many children.', '[laugh]I have ducks. It is nearly the same.'),
  ],
  shunkato: [
    T('count', '', '[calm]I counted for an hour today and did not cast once.', 'And what did you catch?', '[calm]An hour.'),
    T('heron', '012', '[awe]There is a heron at the run who fishes better than I do.', 'Ask it how.', '[sly]It says: stand still and do not talk about it.', { later: ['Has the heron given you any more advice?', '[laugh]Yes. It moved to my place.'] }),
    T('line', '', 'My line is older than my son, and he has broken it three times.', 'And you mend it?', '[warm]Every knot in it has a date.', { not: 'renkato' }),
  ],
  emikato: [
    T('honey', '3', '[up]Honey, ginger, and somebody to make you stay in bed. That is most of medicine.', 'And the rest?', '[laugh]The rest is writing it down.'),
    T('walks', '', 'I prescribe everyone the hill behind the shrine. Nobody collects it.', '[laugh]Is there a smaller size?', 'Half a hill, twice a day.', { later: ['I took your half a hill this morning.', '[glad]And? You look better already, you know.'] }),
    T('night', '', 'They knocked at three last night. It was only the wind, and I was already in my shoes.', '[warm]You should sleep with them off.', 'I tried. The wind knows.'),
  ],
  renkato: [
    T('gauge', '', 'My rain gauge is out by a whole finger. I measured it with the teacher’s.', 'Which of you is right?', '[think]The rain, probably.', { later: ['Is your rain gauge behaving?', '[glad]I found it! There was a snail in it. Snails count as rain, almost.'] }),
    T('sound', '012', '[tell]If you put your ear on the rail of the bridge you can hear the turbine.', 'What does it say?', '[sly]Mostly mmmm.'),
    T('voice', '', '[worry]My voice did something strange in class today.', '[laugh]It will do that for a year. Then you get a new one.', 'I had only just learned to use this one!', { to: 'adult' }),
  ],
  naokato: [
    T('letters2', '', '[glad]I can write my name and also the word for horse.', 'Do you write to horses?', '[calm]We have no horse. That is why I have to write.'),
    T('hundred', '', 'I counted to one hundred on the way here.', '[awe]All in one go?', '[sly]I had a rest at sixty.', { later: ['How far have you counted now?', '[glad]One hundred and four. After that it is the same again.'] }),
    T('rules', '', '[up]At school you may not run inside. You have to do it before.', '[laugh]Do it before?', 'Yes. I use it all up outside.'),
  ],
  goronishi: [
    T('joint', '', 'I cut a joint this morning so tight that I could not get it apart to show you.', 'Then how do I know it is there?', '[laugh]That is what a good joint looks like: nothing.'),
    T('knot', '', 'There is a knot in that board shaped like my old teacher.', 'Will you plane it away?', '[calm]No. I turned it towards the wall. Now it is quiet.'),
    T('stool', '3', 'I promised three people a stool, and I have wood for two.', 'Make a bench.', '[awe]…I have been a carpenter for forty years, and you say that just like that.', { later: ['And the three stools?', '[glad]One bench. They argue about who sits in the middle.'] }),
  ],
  kikunishi: [
    T('soup', '', '[cross]Somebody put a lid on my soup. A soup wants to see what is going on.', '[sly]It was not me.', 'It never is.'),
    T('salt', '', 'Chiyo says more salt. I say less. So we cook it twice.', 'Which one do they finish?', '[laugh]Whichever Jun reaches first.', { not: 'chiyoendo' }),
    T('taste', '', 'I tasted a spring onion today that made me sit down.', 'From whose field?', '[sly]If I say so, there will be none left tomorrow.', { later: ['You still have not told me about that onion.', '[laugh]Because I am still eating them.'] }),
  ],
  junnishi: [
    T('pump', '', 'That pump was fixed by someone very clever and very wrong.', 'Who?', '[laugh]Me, two years ago.'),
    T('spark', '', '[tell]When the lamps come on all at once at dusk, I still hold my breath.', '[warm]So do we. For other reasons.', '[laugh]Have a little trust!'),
    T('bell2', '', 'I would love to know what is in that temple bell. It rings for half a minute.', 'Ask Hari.', '[think]I did. Hari said: patience.', { later: ['Did you find out what the bell is made of?', '[glad]Copper, tin, and a great deal more tin than I would dare.'], not: 'hariadhikari' }),
  ],
  isamuueda: [
    T('knock', '', '[tell]I knocked on that beam and it answered in the wrong key.', 'Is that bad?', '[calm]It is a cedar in a chestnut’s place. It is only shy.'),
    T('noriko', '', 'Noriko can hear a tap drip two houses away.', 'And you?', '[sly]I hear it when Noriko tells me.', { not: 'norikoueda' }),
    T('box', '3', '[calm]I am making a box this winter that has no purpose.', 'What will you put in it?', '[think]If I knew, it would have one.', { later: ['Has the box found a purpose?', '[laugh]The cat lives in it. It never asked me.'] }),
  ],
  norikoueda: [
    T('spring2', '', '[awe]The spring gives the same water summer and winter. Eleven degrees, always.', 'It must be the only calm one here.', '[laugh]I have wondered whether to marry it.', { not: 'isamuueda' }),
    T('taps', '', '[up]One drip a second is a bath a week. I counted.', 'You counted for a week?', '[sly]I counted for a minute, and was cross for the rest.'),
    T('moss', '01', 'The sand in the filter has grown a skin again. That is the part that does the work.', 'And you scrape it off?', '[calm]Only when it has done enough. Like all of us.', { to: 'adult' }),
  ],
  masaendo: [
    T('list', '', '[count]My list for the festival had eleven points. I have done four, and now it has fifteen.', '[laugh]Then stop doing them.', '[think]You may be on to something.', { later: ['How long is the list by now?', '[glad]I lost it. Everything is running beautifully.'] }),
    T('drum', '01', 'The big drum wants new skin, and nobody dares to tell Goro.', 'Why not?', '[sly]He will want to build a new drum around it.', { not: 'goronishi' }),
    T('key', '', 'I carry the key to the hall, and the hall has not been locked in thirty years.', 'Then why carry it?', '[laugh]In case it is ever needed to open a bottle.', { to: 'adult' }),
  ],
  chiyoendo: [
    T('guests', '', 'At the inn I once cooked for forty with one eel.', '[awe]How?', '[sly]Thin slices, and a long story in between.'),
    T('daughter', '', '[warm]A card came from my daughter’s ship. A whale swam along with them for an hour.', 'Did Aya see it?', '[warm]It has been under the pillow ever since.', { not: 'ayaendo', later: ['Any news from the ship?', '[glad]They are in a warm harbour, and she has found decent rice.'] }),
    T('recipe', '3', 'I am writing down the recipes. It is like catching fish with a spoon.', 'What is the hardest?', '[laugh]“Until it smells right.” How do you write that?'),
  ],
  leilahaddad: [
    T('dates', '3', 'My aunt sent dates. I gave each child one, and it was very quiet for a minute.', '[laugh]How did you do that?', '[sly]The stone inside. You have to work around it.'),
    T('year', '', 'I came here for a year. I still have the return ticket.', 'Will you use it?', '[warm]It makes a good bookmark.', { to: 'adult' }),
    T('song2', '', 'The little ones taught me a song today, and I think one word in it is rude.', '[laugh]Which one?', '[sly]I hoped you would not ask that.', { to: 'adult', later: ['And that song, with the rude word?', '[laugh]It means turnip. I asked four people.'] }),
  ],
  tomasreyes: [
    T('hum', '', '[tell]You know what the turbine hums? Very nearly an A.', 'Is that good?', '[glad]It is a little flat when the canal is dirty. I tune it with a shovel.'),
    T('home', '3', 'At home it is summer now. My mother is frying something, I am sure of it.', '[warm]Do you miss it?', 'About noon, mostly.', { later: ['Did you hear from your mother?', '[glad]She sent the recipe. In pinches. How much is a pinch?'] }),
    T('mill', '', 'I like the old mill better than the turbine. Do not tell the turbine.', 'Why?', '[calm]It stops when you go to lunch.'),
  ],
  ayaendo: [
    T('mother2', '', 'My mother says the sea has no smell when you are in the middle of it.', 'That is strange.', '[warm]She says our kitchen has one, though. Even there.'),
    T('string', '', '[glad]I can make the tower with string, and the broom, and one nobody knows.', 'What is it called?', '[sly]Knot.', { later: ['Did you get out of that knot?', '[glad]Leila cut it. It was the best one so far.'] }),
    T('raftname', '012', 'Sora wants to call the raft Thunder. I want to call it Raft.', 'Does it float yet?', '[calm]First the name, then the floating.', { not: 'soramori' }),
  ],
  hirosato: [
    T('shelf', '', 'Somebody put back a jar in the shop with one plum in it.', '[laugh]Polite of them.', '[calm]I left it there. I want to see who comes for the plum.', { later: ['Did anybody come for the last plum?', '[laugh]Rin did. My own family.'], not: 'rinsato' }),
    T('stick', '', '[tell]I notched the wrong stick last week, and two families were rich for a day.', 'Which two?', '[sly]Both have already asked me to do it again.'),
    T('post', '', 'Nine letters today, and seven of them for Aya.', '[warm]From the ship?', '[warm]All at once. They must have found a harbour.', { not: 'ayaendo' }),
  ],
  rinsato: [
    T('ramp', '', 'I have told Goro: one more finger on that ramp, and it is a ramp.', 'And until then?', '[laugh]Until then it is a joke with a slope.'),
    T('parcel', '', 'A parcel came with no name on it. It ticks.', '[worry]It ticks?', '[laugh]It was a clock. I do like a morning like that.', { later: ['No more ticking parcels?', '[sly]One that quacked. Takumi came running.'] }),
    T('race', '012', '[sly]I beat Kai down the shrine road yesterday.', '[laugh]On those wheels?', '[glad]Kai has long legs. I have a long hill.', { not: 'kaisato' }),
  ],
  kaisato: [
    T('town', '', 'In town they asked me if we have electricity.', 'What did you say?', '[sly]I said yes, and could I please charge my phone at theirs.'),
    T('test', '', '[worry]There is a test tomorrow, and the bus shakes too much to read.', 'Then sleep, and read tonight.', '[think]That is what the bus told me.', { later: ['How was the test?', '[glad]Eighty-one. The bus gets half the credit.'] }),
    T('city', '', 'I might go away to study. I might also come back.', '[warm]Koji did both.', '[think]Koji came back with a soil meter. I would want something better.', { to: 'adult', not: 'kojimaeda' }),
  ],
  amaraokafor: [
    T('bp', '', 'Genzo’s blood pressure is better than mine.', 'What is the secret?', '[sly]Eighty-eight steps and no paperwork.', { not: 'genzohara' }),
    T('yam', '', 'I have finally talked Yuki into growing one row of yams.', 'What does one do with a yam?', '[glad,up]Come on Sunday and I will show you. Bring an empty stomach.', { later: ['How are your yams?', '[laugh]Enormous, and shaped like politicians.'], not: 'yukimori' }),
    T('eleven', '', '[think]Eleven years without a doctor, and they were all still alive when I came.', '[laugh]We did not want to be rude.', '[laugh]That explains it.', { to: 'adult' }),
  ],
  benokafor: [
    T('deer', '', '[tell]A deer stood in front of the bus today and looked at the timetable.', '[laugh]Was it late?', 'I was. It made that quite clear.'),
    T('list2', '', '[count]I carry eleven shopping lists, and I can read four of them.', 'What do you do with the rest?', '[sly]Everybody gets soap.', { later: ['You brought me soap again.', '[laugh]Then write more clearly!'] }),
    T('zola2', '', 'Zola asked whether the bus could be raced.', '[worry]And you said no.', '[sly]I said not while there are passengers.', { not: 'zolaokafor' }),
  ],
  zolaokafor: [
    T('fast', '', '[glad]From the bridge to the hall in twenty-six seconds!', '[awe]Who timed you?', '[sly]Everyone I passed.', { later: ['Still twenty-six seconds?', '[glad]Twenty-five. I tied my shoes this time.'] }),
    T('goat', '', '[cross]The goat cheats. It starts before three.', '[laugh]You race against the goat?', 'Not any more. It has no honour.'),
    T('mum', '', 'My mother is the doctor, so I am never allowed to be ill for fun.', '[laugh]That is hard.', '[sly]I have to be very good at it.', { not: 'amaraokafor' }),
  ],
  ifeokafor: [
    T('stone', '', '[glad,give]This stone is smooth on both sides. Feel it!', '[awe]It is. Where did you find it?', '[sly]In my other pocket.', { later: ['Do you still have the smooth stone?', '[calm]I gave it back to the river. It was not finished.'] }),
    T('night2', '', '[think]Where do the ducks put their feet when they sleep?', '…You know, I have never looked.', '[calm]I will look, and tell you.'),
    T('five', '', '[glad,count]I am five. Before that I was four.', 'And after that?', '[calm]We will see.'),
  ],
  saburomaeda: [
    T('hanako', '', 'Hanako gives more milk when I sing. She has bad taste.', '[laugh]What do you sing?', '[sly]Something slow. She does not like to be rushed.'),
    T('early', '', 'I was up at four. The whole valley belonged to me and a rooster.', 'Who had the better half?', '[laugh]The rooster. He has a fence to stand on.', { later: ['Up before the rooster again?', '[sly]He has started to wait for me.'] }),
    T('hay', '12', '[think]Hay smells of the day it was cut. I open a bale in the snow and it is July.', '[warm]Call me when you open the next one.', '[glad]Bring a chair.'),
  ],
  fuyumaeda: [
    T('egg2', '', 'One hen lays in the wheelbarrow. I have not used it for a week.', '[laugh]Can you not move her?', '[calm]You try. She has a look.', { later: ['Did you get your wheelbarrow back?', '[laugh]She has let me have it on Tuesdays.'] }),
    T('goat2', '', '[cross]The goats ate a page of the milk book. Now I owe nobody anything for March.', '[laugh]Clever goats.', '[sly]I am beginning to think so.'),
    T('tail', '3', 'I saw the fox on the ice this morning. It looked at me as if I were late.', 'What did you do?', '[laugh]I said sorry, and counted the hens.'),
  ],
  kojimaeda: [
    T('meter', '', '[tell]My soil meter says the soil is fine. My father says so too, by smelling it.', 'Who was faster?', '[laugh]He was. But mine has a number.', { not: 'saburomaeda', later: ['Is your meter still losing to your father’s nose?', '[glad]We are level. It rained on his nose.'] }),
    T('citylight', '', 'In the city I could not see one star. I thought that was normal.', '[warm]And now?', '[laugh]Now they keep me awake.'),
    T('mud', '01', 'Mud up to the knees, and for this I left an office with a coffee machine.', 'Do you miss it?', '[sly]The machine. Not the office.', { to: 'adult' }),
  ],
  miumaeda: [
    T('swarm', '01', '[awe]A swarm sat in the persimmon tree this morning, as big as a pumpkin.', '[worry]What do you do then?', '[calm]You hold a box under it and ask nicely.', { later: ['Did the swarm stay in your box?', '[glad]They moved in as if they had paid for it.'] }),
    T('apple', '2', 'There is one persimmon right at the top that I leave for the birds.', 'Only one?', '[laugh]The birds are not of the same opinion.'),
    T('sign', '', 'I repainted my sign, and now everybody says the old one was better.', '[sly]What did the old one say?', '[laugh]The same. But crooked.', { to: 'adult' }),
  ],
  umemaeda: [
    T('bridge2', '', 'This is the third bridge I have known. The first one was a tree.', '[awe]And before that?', '[laugh]Before that you had wet feet, and better manners.'),
    T('dance2', '', '[warm]I danced on this square before there was a square.', 'With whom?', '[sly]With several.', { to: 'adult', later: ['You never told me who you danced with.', '[laugh]And I never will. Two of them are still alive.'] }),
    T('eighty', '', 'When I was young, eighty-four was very old.', 'And now?', '[laugh]Now it is only very late.'),
  ],
  hariadhikari: [
    T('mountain', '', 'From my father’s door you saw Manaslu. Here I look out, and there is another white mountain.', 'Is it the same?', '[calm]The snow is. The mountain only holds it up.'),
    T('crow', '', 'A crow comes for the rice I put out. If I am late it knocks on the bell.', '[laugh]On the temple bell?', '[sly]Softly. It was brought up well.', { later: ['Was the crow satisfied with you today?', '[laugh]It left me a button. I think that is a yes.'] }),
    T('oil', '', '[up]One lamp needs a spoon of oil and one minute. People always have the oil.', 'I will find the minute.', '[warm]It has been waiting for you.'),
  ],
  mayaadhikari: [
    T('ginger', '', '[up]Ginger first, then the milk, and never, never the other way round.', 'What happens the other way round?', '[sly]Then you are drinking tea in somebody else’s house.'),
    T('news', '', 'Three people have told me the same secret today.', '[sly]Which secret?', '[laugh]That they do not talk to each other.', { later: ['Are your three with the one secret talking again?', '[glad]All at one bench, over one kettle. I charged them for four cups.'], to: 'adult' }),
    T('snowtea', '3', 'In Gorkha we put butter in the tea when it snows.', '[think]Butter?', '[glad,give]Come by tomorrow and say that again.'),
  ],
  bishaladhikari: [
    T('doko', '', '[tell]My grandfather carried a stove up to Manang in a doko. And my grandmother’s complaints.', 'Which was heavier?', '[laugh]The stove he could put down.'),
    T('bamboo', '012', 'Bamboo grows a hand a day now. If you sit still, you can hear it creak.', '[awe]Did you?', '[sly]I fell asleep, and it was taller than me.', { later: ['How is the bamboo?', '[laugh]It has seen over the roof. I think it likes the view.'] }),
    T('left', '3', 'I wove a basket yesterday with a left turn in it. It only stands facing the door.', '[laugh]Will you undo it?', '[calm]Sita keeps the onions in it. They look relieved.', { not: 'sitaadhikari' }),
  ],
  sitaadhikari: [
    T('marigold', '012', '[glad]Plant marigolds between the cabbages, and the caterpillars lose their way.', 'Is that true?', '[sly]It is true enough for the caterpillars.'),
    T('thread', '', 'A garland needs an even number of flowers, or somebody notices.', '[think]Who?', '[laugh]My mother-in-law. From the other end of the valley.', { not: 'mayaadhikari', to: 'adult' }),
    T('song3', '', 'I caught myself singing the weeding song from home, and Yuki knew the second part.', '[awe]How?', '[warm]I must have been singing it for four years.', { not: 'yukimori', later: ['Are you and Yuki still singing in the field?', '[glad]We have three songs now. The radishes grow away from us.'] }),
  ],
  asmiadhikari: [
    T('three', '', '[glad]I know three words for snow and four for butterfly!', 'Say the butterflies.', '[up]Putali, chōchō, butterfly, and the one that Ife made up.', { later: ['Do you have a new word for me?', '[glad]Yes! Kunyā. It is when your foot is asleep.'] }),
    T('kite', '2', '[tell]In Dashain everybody flies kites, to tell the sky that it may stop raining.', 'Does it listen?', '[calm]You have to have a very long string.'),
    T('bell3', '', 'Grandfather lets me ring the little bell. Not the big one. The big one has to be reached first.', '[warm]How much is missing?', '[size]This much. Or a stool.', { not: 'hariadhikari' }),
  ],
  tarohayashi: [
    T('heat', '', '[glad]My compost is sixty degrees inside. You could boil an egg in it.', '[laugh]Have you?', '[sly]Once. Nobody wanted half.', { later: ['Anything cooking in the compost?', '[laugh]Potatoes, and this time I told nobody.'] }),
    T('spoon', '', '[give]I found a silver spoon among the peelings. Whose is it?', 'What does it look like?', '[sly]Like somebody who does the washing-up with their eyes shut.'),
    T('worms', '012', 'People thank the farmer. Nobody has ever thanked a worm.', '[calm]Tell them I said thank you.', '[warm]I will. They will not know where to look.'),
  ],
  seijitokita: [
    T('steps', '', 'A hundred and eighty-eight steps, and I have counted them every morning.', 'Is it always the same number?', '[sly]On Mondays there are more.', { later: ['Still a hundred and eighty-eight?', '[laugh]I lost count at ninety. Somebody said good morning.'] }),
    T('rope', '', '[tell]One does not pull a bell. One draws the beam back and lets it decide.', 'And if it decides wrongly?', '[calm]In thirty years it has not.'),
    T('owl', '23', 'An owl has moved in over the bell.', '[awe]Does it stay when you ring?', '[laugh]It looks at me as if I were the one who is late.'),
  ],
  nagitokita: [
    T('wicks', '', '[think]Fifty wicks, and each of them wants to be lit differently.', 'How differently can one light a wick?', '[laugh]Ask me again when the wind is up.', { later: ['How are the fifty wicks?', '[glad]Forty-nine behave. The one by the steps is an artist.'] }),
    T('evening', '012', 'From up there one sees every lamp in the valley go on.', '[ask]Can you see ours?', '[sly]Yours is always the last.'),
    T('noise', '', 'People ask whether it is loud up there.', 'Is it?', '[calm]It is quiet afterwards. That is what I climb up for.'),
  ],
};
/** Between two people in particular: the first of the two begins. */
export const PAIRS = {
  'yukimori+kenjimori': [T('ky1', '', 'You talked about that paddy in your sleep.', '[think]What did I say?', '[laugh]“More to the left.”'), T('ky2', '', '[warm]Sora has your father’s walk. Have you noticed?', '[laugh]I have noticed the mud he left, with the same walk.', '[warm]That too.')],
  'yukimori+soramori': [T('sy1', '', 'Have you washed behind your ears?', '[think]Which ears?', '[laugh]The ones that do not hear me.')], 'hanamori+kenjimori': [T('hk1', '', 'Papa, does rice know that it is rice?', '[think]I think it finds out in the autumn.', '[calm]Poor rice.')],
  'hanamori+tomimori': [T('ht1', '', '[give]Grandma, this bean has a face.', '[awe]Then we do not cook that one.', '[glad]I will tell it!')], 'meiono+daichiono': [T('dm1', '', 'There is sawdust in the rice again.', '[sly]That is not sawdust, that is oak.', '[laugh]Then eat it slowly.'), T('dm2', '', 'Riku drove a chair to school and back this morning.', '[laugh]Any passengers?', 'The cat. It got off early.')],
  'daichiono+rikuono': [T('dr1', '', 'What will you be when you drive the bus?', '[glad]On time!', '[laugh]Then you will be the first.')], 'genzohara+sachihara': [T('gs1', '', 'Is the tea hot?', '[laugh]Is the river wet?', '[warm]I only wanted to hear you say it.')], 'sachihara+genzohara': [T('gs2', '', 'You have your jacket buttoned wrong.', 'Since when?', '[laugh]Since 1968.')],
  'genzohara+takumihara': [T('gt1', '', 'In my day we weeded on our knees.', '[sly]In your day there were no ducks.', '[laugh]There were. We ate them.')], 'emikato+shunkato': [T('es1', '', 'You smell of river.', '[sly]The river says I smell of clinic.', '[laugh]Then it is even.')],
  'renkato+shunkato': [T('rs1', '', 'If I catch supper, do I still have to do the sums?', '[think]How many fish would it take?', '[laugh]That is a sum!')], 'emikato+naokato': [T('en1', '', '[warm]Did you eat your lunch today?', '[calm]I ate the middle.', 'And the edges?', '[sly]Ren is good at edges.')],
  'kikunishi+goronishi': [T('gk1', '', 'You have been looking at that chair for an hour.', '[think]It is looking back.', '[laugh]Then one of you should sit down.')], 'goronishi+junnishi': [T('gj1', '', 'Iron rusts, you know. Wood only gets better.', '[sly]Then why do you keep asking me for nails?', '[laugh]I do not. I ask for hinges.')],
  'goronishi+isamuueda': [T('gi1', '', 'I say a third of a finger. You say half.', '[calm]And the beam says nothing, because it fits.', '[laugh]It fits because we both cut it.'), T('gi2', '', 'Do you remember the hall? Not one nail.', '[sly]One nail.', '[cross]We agreed never to speak of it.', '[laugh]Half a nail, then.')],
  'isamuueda+norikoueda': [T('in1', '', 'The kitchen tap drips.', 'I heard it.', '[sly]I know that you heard it. I am telling you that I heard you hear it.')], 'chiyoendo+masaendo': [T('cm1', '', 'Your list was in the rice jar.', '[awe]I looked for it everywhere!', '[sly]Point six says “buy rice”.')],
  'chiyoendo+kikunishi': [T('ck1', '', 'A little more salt.', '[cross]A little less.', 'Then we are agreed.', '[laugh]As every day.')], 'ayaendo+chiyoendo': [T('ac1', '', 'Grandma, does the whale know my name?', '[warm]By now I should think so. She tells it every evening.', '[warm]Then I will learn its name too.')],
  'hirosato+rinsato': [T('hr1', '', 'We are out of string.', '[sly]We are not. Aya has it.', '[laugh]All of it?')], 'rinsato+kaisato': [T('kr1', '', 'You have grown again. Stop it.', '[laugh]I cannot reach the brake.', 'Then at least fetch me that jar.')], 'amaraokafor+benokafor': [T('ab1', '', 'You hum when you drive. The whole valley knows the tune.', '[sly]And? Do they like it?', '[laugh]They walk to it.')], 'benokafor+amaraokafor': [T('ab2', '', '[warm]Have you slept?', 'A little, between two coughs.', '[warm]Whose?', '[laugh]Neither of them mine.')],
  'ifeokafor+zolaokafor': [T('iz1', '', 'You may race me, but you have to be slow.', '[sly]How slow?', '[calm]As slow as a stone.')], 'amaraokafor+emikato': [T('ae1', '', 'Quiet day?', '[worry]Do not say that word!', '[laugh]Sorry. I take it back.')], 'fuyumaeda+saburomaeda': [T('fs1', '', 'The goat was in the kitchen.', 'What did it want?', '[laugh]Your hat. It has it.')],
  'kojimaeda+saburomaeda': [T('ks1', '', 'Six and a half. That is the acidity.', '[calm]I would have said: good.', '[laugh]It means good.')], 'kojimaeda+miumaeda': [T('km1', '', 'You could sell twice as much honey with a proper label.', '[sly]And who would I say made it? Bees, seventy thousand of them, all signed?', '[laugh]In very small letters.')],
  'umemaeda+genzohara': [T('ug1', '', 'You were a terrible dancer, Genzo.', '[sly]I was saving my feet.', '[laugh]You were saving mine, I hope.')], 'umemaeda+saburomaeda': [T('us1', '', 'Your father sang to the cows too.', 'Did it help?', '[laugh]It helped your father.')], 'nagitokita+seijitokita': [T('st1', '', 'You rang four a little early today.', '[sly]The bell was impatient.', '[laugh]The bell is three hundred years old. It is never impatient.')], 'hariadhikari+seijitokita': [T('hs1', '', 'Your lamps look well up there.', '[warm]Your lamps. You showed us how to fold the wick.', '[laugh]Then let us say they are the hill’s.')], 'hariadhikari+nagitokita': [T('hn1', '', 'Do you light them with the sun or against it?', '[laugh]I go one way and Seiji goes the other.', '[calm]Then somebody is always right.')], 'hariadhikari+mayaadhikari': [T('hm1', '', 'The god has had his breakfast. When do I get mine?', '[sly]Does he complain about the salt?', '[laugh]Never.', 'Then sit down next to him.')],
  'bishaladhikari+sitaadhikari': [T('bs1', '', '[warm]Asmi corrected my Nepali today.', '[laugh]Mine too. In Japanese.', '[warm]My mother would have cried laughing.')], 'asmiadhikari+mayaadhikari': [T('am1', '', 'Hajuraama, tell me again how you crossed the bridge with the goat.', '[laugh]The goat crossed with me. I was the one who cried.', '[glad]Now with the voices!')], 'asmiadhikari+hariadhikari': [T('ah1', '', 'Does Shiva mind the snow?', '[calm]He lives in it. It is we who put on socks.', '[glad]I will lend him one.')],
  'soramori+renkato': [T('sr1', '012', 'Four barrels would do it.', '[think]Five. One is for Aya.', '[laugh]Aya is not that heavy.', 'It is for her opinions.')], 'zolaokafor+ayaendo': [T('az1', '', 'Race you to the bridge.', 'You always win.', '[sly]That is why I ask.')], 'hanamori+ifeokafor': [T('hi1', '', '[give]This one is a queen. You can tell by the stripe.', '[awe]Does it have a house?', '[calm]We have to dig one.')],
  'yukimori+sitaadhikari': [T('ys1', '', 'Your row is straighter than mine.', '[laugh]Because I follow yours.', '[think]…So who is following whom?')], 'meiono+leilahaddad': [T('ml1', '', 'Your little ones asked mine whether the moon is open today.', '[laugh]What did yours say?', '[sly]Only for registered customers.')], 'junnishi+tomasreyes': [T('jt1', '', 'If the bearing lasts until spring, I owe you a supper.', '[sly]And if it does not?', '[laugh]Then we eat in the dark.')],
  'benokafor+shunkato': [T('sb1', '', 'You frighten them with that cough.', '[sly]That is my call. They know me.', '[laugh]That is what I am saying.')], 'hirosato+masaendo': [T('hm2', '', 'Forty paper lanterns, you said.', '[think]I said fourteen.', '[laugh]Then we will have a very bright year.')],
};
