This tool makes the whole top-down game: walking, fighting, dialogue, inventory, quests, menus, saving, phones and gamepads are already made and tested. Don't read the tool's code, and don't write game code for those things.

## From a drawing or a photo

Don't open the picture. One command reads the handwriting and makes the game:

`TOOL new drawing.jpg FOLDER`

It prints the map it understood. A name it knows (wall, tree, water, house, door, key, chest, enemy, player, exit) becomes that thing, and any other name becomes a person. If something is wrong, run it again with `--names "name in the drawing=w"`.

## From an idea

1. `TOOL help` prints the format of the file. Read it once.
2. Write a `game.json` with the maps, the people and what they say. Two to four rooms are enough for a first version.
3. `TOOL check game.json` lists every mistake with where it is, and plays the game to say whether it can be finished and in what order. Look at the warnings too. You don't need to play it yourself.
4. `TOOL new game.json FOLDER` makes the project. `--base web` (browsers, phones and Windows) is the default, and `--base godot` makes a Godot 4 project. If the person didn't choose, use `web` and say so.
5. Tell the person how to open it, in one or two sentences: double-click `index.html`.

## Changing it later

Change `game.js` in the project (in Godot, `data/game.json`) and run `TOOL update FOLDER`, which checks it and draws what is new. Write code only for what the file can't describe.

People who prefer the mouse have a visual editor: the README at https://github.com/goncalo-floro/easytp-topdown links to it. It opens the same file.

## To show it to people

For covers, a video, a GIF, or the texts for itch.io and GitHub, don't take pictures or write them yourself. If the Showcase plugin is installed, run its command with this project's folder, `make FOLDER`: it recognizes the project, walks through the rooms and makes everything. It needs the `web` base.
