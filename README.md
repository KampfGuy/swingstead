# Swingstead

**Play it in a browser or VR headset: https://kampfguy.github.io/swingstead/**

An original VR game: swing by your arms, build with blocks, make guns and machines, win over villages and lead nations with friends.
There is nothing to install. Open the link, press **Turn on voice chat** if you want to talk, then press **Play in VR**.
You land on a small island with a computer. Poke its screen, or point at it and pull the trigger.

- **Play:** join a public lobby (10 players each).
- **Private:** type a friend's code, or make a new world and share its code (16 players).
- **Name** and **Fur:** change how others see you.

## Moving

Push off the ground to run and jump. The ground never holds your hands, and you glide up single block steps.
Walls two blocks or taller do hold: press a hand on one to hang, and pull down hand after hand to climb. Pull your hand away to let go. Shove hard with both hands to kick away from a wall.

## Villages, armies and war

- Every village has villagers and soldiers. The soldiers fight back if you hurt anyone.
- **Win a village over:** found your nation inside an independent village, or stand in its middle for 12 seconds once you have one. If you hurt nobody there, its soldiers become your army.
- **Conquer it:** attack, defeat its soldiers, then hold the middle.
- **Command your army** on the Army page: follow me, hold here, guard, or march on a village. Recruit soldiers for 5 glint and tanks for 25. Tanks are driven by their own crews.
- **Raiders** attack villages every few minutes. If they win, the village is lost. Beating them earns glint.
- **AI nations** hold villages, declare war, make peace and march on each other, and sometimes on you.
- Each village you hold pays 5 glint a minute. In public lobbies, players only hurt each other when their nations are at war.

## Controls

| Action | VR | Keyboard and mouse |
| --- | --- | --- |
| Move | Push, swing and climb with your hands | WASD, Space |
| Turn | Right stick left/right | Mouse |
| Change block | Right stick up/down while building | Mouse wheel |
| Microphone | Click left stick | V |
| Place a block, fire, launch | Right trigger | Left click |
| Break a block | Right grip | Right click |
| Board a machine, talk to a villager | Left trigger | E |
| Menu | X or A | Tab |
| Swap building and gun | Y or B | 1 and 2 |
| Drive | Left stick, right stick up/down to climb | WASD, Space, Shift |
| Aim cannons | Point your right hand | Look |
| Leave a machine | Y, B or left trigger | E |

## Voice chat

Turn the microphone on from the main menu, before entering VR. Click the left stick (or press V on a keyboard) to mute or talk.
The Voice page in the menu chooses who hears you: players within 45 m, your nation, or everyone. You can mute any player there.
Sound is sent only while you speak, passes through the world's host and is never recorded.

## How it works

- The page is plain files in the `docs` folder, hosted by GitHub Pages. The first player in a world hosts it from their browser, and others connect to them.
- If the host leaves, another player takes over and the world carries on.
- Worlds are saved in the browsers of the people who played in them. Clearing site data removes them.
- The free public [PeerJS](https://peerjs.com) service introduces players to each other, and public STUN servers from Cloudflare and Google help them connect. Some strict networks block direct connections.
- Players in the same world can technically see each other's internet address. Use a private code to play only with friends.

To try changes before publishing, run `Start Swingstead.bat` on Windows and open http://localhost:8080. It serves the same page from your PC.

## Make your own machine

Build it from crafted blocks (planks, hull plate, cloth and so on), with exactly one **Helm**. Add **Engines** for speed and
**Cannons** to fight. The ground is never picked up with it, but any other crafted blocks touching it are, so leave a gap.
Open Machines, choose ship, plane or artillery, face the way its front should point, then launch it. Ships need water nearby.
You can walk on any machine while it moves, and climb its sides with your hands.
