# Board Game Portal

Original two-player board games you can play on two phones, on any network.

- **Silent Approach**: a co-op game with secret dice. You can't talk while you place dice on a shared control panel to land together. The theme can be switched between airliner and space dock.
- **Hidden Ranks**: hidden armies on a 10×10 field. Ranks are only revealed in combat, and you win by capturing the enemy Banner.
- **Twin Crowns**: a card-drafting duel over 3 ages, with monuments. You win by military, science or points.

## How to play
1. Open the site and enter your name.
2. Tap **Create** on a game and share the 5-letter code, or use the **Invite** link.
3. Your friend opens the site and taps **Join**.

The phones talk through public MQTT relays over secure WebSockets (HiveMQ and EMQX, both used at once), so it works on any network. The host's phone keeps the game state, so the host should keep the page open. If someone drops, they reconnect automatically with the same code.

Plain static HTML/JS, with no build step.
