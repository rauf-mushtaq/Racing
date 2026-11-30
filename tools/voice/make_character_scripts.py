# Writes tools/voice/by_character.md (every character's lines, a section each) and tools/voice/characters/NN_name.md (one file per character, to send to
# whoever records them), from tools/voice/lines.json. Each line keeps its number in the whole game (#1 to #127), so recordings can be matched up
# whoever records them and in whatever order. Run: python3 tools/voice/make_character_scripts.py
import json, re, os
HERE = os.path.dirname(os.path.abspath(__file__))
L = json.load(open(os.path.join(HERE, 'lines.json')))
TIPS = {
 'You (Ace)': 'the hero: calm, a bit tired, back home after five years away; dry, few words',
 'Dez': "Ace's old friend: quick and dry, a little cocky, loyal",
 'Mama Lu': 'older, warm, slow, knows everyone: motherly, with some sass',
 'Thug': 'rough and loud, a bully',
 'Rufus': 'boss of the car thieves: a fast talker, impatient',
 'Wire': 'the hacker: quick, nerdy, a bit nervous',
 'Juno': 'the pilot: confident, cool, relaxed',
 'The Admiral': 'boss at the docks: deep, slow, pompous',
 'Snake': 'gang boss: low, quiet and menacing',
 'The Preacher': 'desert biker boss: slow, preachy, dramatic',
 'Det. Vance': 'the crooked detective: cold, smug',
 'Silas Crane': 'the rich developer: smooth and posh at first, then rattled',
 'Pops': 'old man, gravelly, proud',
 'Police officer': 'a patrol officer at a traffic stop: flat, bored, official',
 'Police (chase)': 'an officer shouting in a chase, out of breath',
 'Inmate': 'prisoners in the cells: ideally a different voice for each line (mumbly, grumpy, chatty)',
 'Officer': 'a jail guard: stern',
 'Sergeant': 'the desk sergeant at the police station: tired, bored',
}
HOW = ['1. Each line has a number, like **#14**. Say the **number**, wait a second, then say the line. Leave a second or two of quiet after it.',
       '2. Fluffed one? Say the number again and redo it: the last take of each number is the one used.',
       '3. All in one recording is fine, or several. The numbers say where everything goes, so the order does not matter, nor whose recording a line is in.',
       "4. Phone voice memo is fine. A quiet room with soft things around (a bedroom, not a kitchen or a bathroom), the phone a hand's width from your mouth, a little to one side.",
       '5. *In italics, before a line:* what was said just before it, so you know what you are answering. Do not read that out.']
order = []
for l in L:
    if l['who'] not in order: order.append(l['who'])
slug = lambda w: re.sub(r'[^a-z0-9]+', '_', w.lower()).strip('_')
name = lambda w: 'Ace' if w == 'You (Ace)' else w
out_dir = os.path.join(HERE, 'characters'); os.makedirs(out_dir, exist_ok=True)
for f in os.listdir(out_dir): os.remove(os.path.join(out_dir, f))
scene = lambda l: ('Story: ' + l['mission']) if l['mission'] else l['section'][0].upper() + l['section'][1:]
allmd = ['# Lines for each character', '', f'Every spoken line in the game ({len(L)}), split by who says it: a section per character, so each person you record gets only their own lines. (The same, one file per character, in `tools/voice/characters/`.)', '',
         '## How to record (send this part to everyone)', '', *HOW, '', "## Who's who", '', '| Character | Lines | How they sound | Numbers |', '|---|---|---|---|']
for w in order:
    ls = [l for l in L if l['who'] == w]
    allmd.append(f"| {w} | {len(ls)} | {TIPS.get(w, '')} | {', '.join('#' + str(l['n']) for l in ls)} |")
allmd.append('')
for k, w in enumerate(order, 1):
    ls = [l for l in L if l['who'] == w]
    sec = [f'## {w}', '', f'**{len(ls)} line{"s" if len(ls) > 1 else ""}.** How they sound: {TIPS.get(w, "")}.']
    cur = None
    for l in ls:
        if scene(l) != cur: cur = scene(l); sec += ['', f'### {cur}', '']
        prev = next((p for p in reversed(L[:l['n'] - 1]) if p['mission'] == l['mission'] and p['section'] == l['section']), None)
        cue = ''
        if prev and l['mission']: cue = '*(carrying on)*  \n' if prev['who'] == w else f"*({name(prev['who'])} has just said: \"{prev['text']}\")*  \n"
        note = f"  *({l['note']})*" if l['note'] else ''
        sec += [f"{cue}**#{l['n']}** {l['text']}{note}  ", '']
    allmd += sec + ['']
    one = [f'# {w}: your lines', '', 'For a game called Sunset City.', '', *HOW, ''] + sec
    open(os.path.join(out_dir, f'{k:02d}_{slug(w)}.md'), 'w').write('\n'.join(one) + '\n')
open(os.path.join(HERE, 'by_character.md'), 'w').write('\n'.join(allmd) + '\n')
print(len(order), 'characters,', len(L), 'lines')
