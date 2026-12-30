# The short file that describes a top-down game

Write only the maps, the people and what they say. Walking, fighting, dialogue, inventory, quests, menus, saving, phones and gamepads already exist.

## Example

```json
{
  "name": "Ana's flower", "language": "en", "hero": "fox",
  "people": { "ana": { "name": "Ana", "look": "granny", "says": [
    { "if": "has flower", "text": ["How lovely!", "Thank you."], "take": "flower", "done": "find", "end": true },
    { "if": "doing find", "text": "It's in the cave." },
    { "text": "Will you bring me a flower?", "ask": { "Yes": { "text": "Great!", "start": "find" }, "No": "What a pity." } }
  ] } },
  "items": { "flower": { "name": "Blue flower", "look": "flower", "color": "blue" } },
  "quests": { "find": { "title": "A flower for Ana" } },
  "legend": { "A": { "npc": "ana" }, "f": { "item": "flower" }, "C": { "chest": "key" } },
  "rooms": {
    "village": { "title": "Village", "theme": "field", "map": ["TTTTTTTTT", "T..HHH..T", "T..HHH.AT", "T.P.....1", "TTTTTTTTT"] },
    "cave": { "title": "Cave", "theme": "cave", "dark": true, "map": ["#########", "1..w..#f#", "#.....L.#", "#C....###", "#########"] }
  }
}
```

## The map

Each character is one square, and all rows have the same length.

`.` ground, `#` wall, `T` tree, `R` rock, `H` house (several together), `~` water, `=` bridge, `:` path, `,` plants, `^` spikes that hurt, `P` start (exactly one), `F` end, `o` coin, `h` heart, `k` key, `L` locked door (uses one key), `c` chest with 5 coins, `b` block to push, `_` floor button, `G` gate, `w` enemy that wanders, `e` enemy that chases, `s` enemy that shoots, `1` to `9` doors.

- **Doors:** the same number in exactly two places links them. Each needs a free square next to it. In a house, put the number in the middle of the last row of `H`.
- **Gates:** `G` opens when every `_` in the room is pressed. In a room without `_`, it opens when no enemies are left.
- **Other characters** go in `legend`: `{ "npc": id }`, `{ "sign": "text" }` (with `"look"`: `lighthouse`, `boat` or `well`, it is that big thing instead of a sign), `{ "item": id }`, `{ "chest": "3 coins" }`, `{ "enemy": id }`, `{ "lock": id }` (add `"keep": true` so it isn't used up), `{ "tile": "T" }`.

## The parts

- **Game:** `name`, `description`, `language` (`pt`, `en`, `es`, `fr` or `de`, for the menus), `hero`, `hearts` (3), `speed` (4.5), `weapon` (`sword`, `bow`, `both` or `none`), `intro` (text at the start), `end` (`{ "if", "not", "text" }`: the condition for `F`, what to say if it isn't met, and what to say when you win).
- **Rooms:** `title`, `theme` (`field`, `forest`, `cave`, `house`, `castle`, `desert`, `snow`, `beach`), `dark`, `map`.
- **People:** `name`, `look`, `color`, `says`. Looks, also for `hero`: `knight`, `mage`, `girl`, `boy`, `elder`, `granny`, `farmer`, `king`, `queen`, `guard`, `pirate`, `robot`, `cat`, `fox`.
- **Lines in `says`:** the first one whose `if` holds is said, so the one without `if` goes last. `text` can be a list of pages. Also `ask` (2 to 4 answers), `give`, `take`, `start` and `done` (quests), `heal`, `leave`, `end`. What they give, they give once.
- **Conditions:** `has key`, `has 3 coins`, `doing quest`, `done quest`, `met person`, `beat enemy`, with `not` before for the opposite and commas to join them.
- **Items:** `name`, `look`, `color`, `gives` (`sword`, `bow`, `boots` or `heart`). Looks: `key`, `potion`, `flower`, `gem`, `ring`, `book`, `letter`, `food`, `sword`, `bow`, `boots`, `star`, `heart`. `coins`, `heart` and `key` already exist.
- **Enemies:** `from` (`w`, `e` or `s`), `look` (`slime`, `bat`, `plant`, `skeleton`, `ghost`, `crab`), `color`, `health`, `speed`, `damage`, `size`, `boss`, `shoots`, `drops`.
- **Colors:** `red`, `orange`, `yellow`, `green`, `blue`, `purple`, `pink`, `brown`, `white`, `black`.

There must be a way to finish: an `F` in a map, or `"end": true` in a line.
