# Swingstead

**Play it in a browser or VR headset: https://kampfguy.github.io/swingstead/**

## The web version

The page above is plain files in the `docs` folder, hosted by GitHub Pages. No game server is needed:

- The first player in a world hosts it from their browser. Others connect directly to them, from any network.
- If the host leaves, another player takes over and the world carries on.
- Worlds are saved in the browsers of the people who played in them. Clearing site data removes them.
- Private worlds hold 16 players and public lobbies hold 10.
- The free public [PeerJS](https://peerjs.com) service introduces players to each other, and public STUN servers from Cloudflare and Google help them connect. Some strict networks block direct connections.
- Players in the same world can technically see each other's internet address. Use a private code to play only with friends.

Everything below about a host PC is for the optional Windows server, which works without the internet.

An original VR game: swing by your arms, build with blocks, make guns and machines, and run nations with friends.
There is nothing to install. The server uses the .NET that is part of Windows, and the headset uses its own browser.

## Play in the headset (no Link, no Air Link)

1. Double-click `Start Swingstead.bat` and keep its window open.
2. If Windows Firewall asks, allow access on **private networks**.
3. In the headset, on the same Wi-Fi, open the browser and go to the `https://...:8443` address shown in the window.
4. The browser warns that the connection is not private, because your PC made its own certificate. Choose Advanced, then proceed. Only do this for your own PC's address.
5. Press **Turn on voice chat** if you want to talk, and allow the microphone. Then press **Play in VR**.
6. You land on a small island with a computer. Poke its screen, or point at it and pull the trigger.

## The computer

- **Play:** join a public lobby. It puts you with whoever is already playing. Lobbies hold 10 players, and a new one opens when they are full.
- **Private:** type a friend's code, or make a new world and share its code. Private worlds hold 24 players. Your last codes are kept as buttons.
- **Name** and **Fur:** change how others see you.

To come back, open the menu, choose Play, then **Leave to the lobby**.

## Who can join a host PC

Everyone must open the address of the same host PC, on the same network. "Public" here means public to those players only.
In public lobbies, damage only counts between nations at war. In private worlds, anyone can switch damage on or off.

Worlds are saved every 10 seconds in the `worlds` folder.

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
The Voice page in the menu chooses who hears you:

- **Nearby:** players within 45 m, heard from where they stand.
- **Nation radio:** your nation's members, anywhere.
- **Everyone:** the whole world.

You can mute any player there. Sound is sent only while you speak. It passes through the game server on the host PC and is never recorded.

## Make your own machine

Build it from crafted blocks (planks, hull plate, cloth and so on), with exactly one **Helm**. Add **Engines** for speed and
**Cannons** to fight. The ground is never picked up with it, but any other crafted blocks touching it are, so leave a gap.
Open Machines, choose ship, plane or artillery, face the way its front should point, then launch it. Ships need water nearby.
You can walk on any machine while it moves, and climb its sides with your hands.
