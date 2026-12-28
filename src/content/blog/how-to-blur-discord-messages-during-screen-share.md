---
title: "How to Blur Messages on Discord While Sharing"
description: "Discord's Streamer Mode hides account details, not your chats. Here is how to blur messages, usernames and DMs while screen sharing, streaming or recording."
date: "2026-12-01"
tags: ["discord", "screen sharing", "streaming", "privacy", "blur"]
image: "https://amrita-labs.com/assets/blog/discord/discord-chat-blurred.png"
relatedProducts: ['privacy-blur-discord']
faq:
  - question: "How do I blur messages on Discord?"
    answer: "In the Discord web app in Chrome, enable the message and context zones in Privacy Blur for Discord, then confirm the rendered page is blurred before sharing the tab or window."
  - question: "How do I hide Discord DMs during screen sharing?"
    answer: "Blur the DM and channel list as well as message text and usernames, then share only the intended browser tab or window. Discord Streamer Mode alone does not hide DM conversations."
  - question: "Does Discord Streamer Mode hide messages?"
    answer: "No. Streamer Mode can hide personal account details and control notifications and sounds, but it does not blur channel messages, DM previews, usernames, or server names in the live interface."
  - question: "Does it work in the Discord desktop app?"
    answer: "No. Privacy Blur for Discord is a Chrome extension and works only on the Discord browser version. The free settings in the live version do not persist across page reloads."
---

Sharing a Discord window on a call exposes more than the channel you are talking about. The server list shows which communities you belong to. The DM list shows names and the first line of recent conversations. New messages appear in the channel as they arrive, and usernames and avatars are visible throughout.

Discord has a built-in feature for part of this problem. It does not cover all of it. This guide explains what Streamer Mode does, where it stops, and how to blur the rest before you share, stream or record.

[Privacy Blur for Discord](https://amrita-labs.com/privacy-blur-discord/?utm_source=amrita-labs&utm_medium=owned-content&utm_campaign=privacy-blur-discord_blog&utm_content=how-to-blur-discord-messages-during-screen-share) is a free Chrome extension that blurs sensitive Discord content, including messages, usernames, servers, DMs, avatars and media, during screen sharing, streaming or recording. It runs on the Discord web app in Chrome, which is the surface this guide covers.

## What Discord's Streamer Mode does

Streamer Mode is Discord's own feature for protecting personal information while you broadcast. According to Discord's [Streamer Mode 101](https://support.discord.com/hc/en-us/articles/218485407-Streamer-Mode-101) page, the Hide Personal Information option hides items such as your email address, connected accounts and discriminator tags. Related options can also block Discord's desktop notifications and mute notification and channel-join sounds.

That is useful, and you should consider turning it on. But it is designed to protect account details, not to hide what is written in your channels and direct messages. Message text, the DM list, the server list and other people's usernames are the content most people are worried about, and those remain visible to your audience.

## What stays visible without a blur

Before a call, open Discord and look at it as a viewer would. These areas typically expose private information:

- **Messages in the open channel,** including anything that arrives while you present.
- **The DM list,** which shows names and often the first line of a conversation.
- **Usernames and avatars** of other members.
- **The member list,** which shows who is online and what they are doing.
- **Media,** such as images and videos posted in a channel.
- **The compose box,** if you start typing something you did not intend to show.

Notification settings can reduce surprises. They cannot control what Discord renders inside the window you share.

## Step 1: Share one window or tab, not the screen

Always choose the narrowest option your meeting or streaming tool offers. In Zoom, Google Meet and Microsoft Teams, select a specific window or a browser tab instead of the entire screen. Sharing a single Chrome tab is the narrowest choice for web content, because your other tabs and your desktop stay out of view.

This keeps unrelated applications and desktop banners out of the shared view. It does not change what Discord displays inside the window you picked, which is why the next steps matter.

## Step 2: Turn on Streamer Mode

Open Discord's user settings and look for Streamer Mode. Enable it, and review the options beneath it. If you present or stream regularly, the notification and sound options are worth enabling for the duration of the session. Discord documents the available options on its Streamer Mode page, linked above, and menus can change between versions, so check the labels in your own client.

Turn the extra options off again when you finish, so that you do not miss real notifications later.

## Step 3: Blur what remains with Privacy Blur

This is where a blur layer applies. Privacy Blur for Discord adds a small floating panel to the Discord web page. The panel provides eight independent blur zones: messages, usernames, the channel and DM list, activity status, avatars, the compose box, images and videos, and the member list. A separate hover-to-reveal option lets you read a blurred item on your own screen.

![Privacy Blur for Discord showing a Discord channel with message text and usernames blurred](https://amrita-labs.com/assets/blog/discord/discord-chat-blurred.png)

You choose the zones you need and use one master toggle to switch blur on or off. New messages that arrive while blur is active are blurred as they appear, so a message that lands mid-call is already hidden when it renders.

![Privacy Blur for Discord panel listing eight blur zones: messages, usernames, channel and DM list, activity status, avatars, compose box, images and videos, and member list](https://amrita-labs.com/assets/blog/discord/discord-blur-zones-panel.png)

These images are the extension's Chrome Web Store screenshots, shown on a sample server.

A practical starting point for most calls is to enable messages, usernames, the channel and DM list, and avatars. For a recorded tutorial, add images and videos and the member list. If you present from a shared space, add the compose box so that unsent text is hidden as well.

## Step 4: Check the result before you share

Look at your Discord window the way your audience will:

1. Open the channel you plan to show and confirm that messages are blurred.
2. Open the DM list and check that names and previews are hidden.
3. Scroll the member list and check usernames and avatars.
4. Ask someone in the channel to send a short test message, or wait for one, and confirm it arrives blurred.
5. Click into the compose box and type a test word to confirm that the zone behaves as expected.

Only then start sharing. If anything looks wrong, stop sharing, fix it and start again.

## Hover to reveal, and why to use it carefully

Hover-to-reveal shows a blurred item while your pointer is over it, so you can read something without turning blur off. That reveal appears in the window you are sharing. Anyone watching can see what you reveal while it is visible. If you need to read a private message, stop sharing first. Hover reveal is a convenience, not a way to read private content during a live share.

## Pro options for regular presenters

The extension is free to install. A one-time Pro upgrade adds settings that persist across page reloads, keyboard shortcuts for the master toggle and each zone, keyword rules that automatically blur messages containing words you choose, and sender rules that blur all messages from specific users. Keyword and sender rules are useful if you moderate a server or often discuss specific topics, because they do not depend on you remembering to toggle a zone.

## Settings for common situations

The right combination depends on why you are sharing.

**Streaming gameplay.** Viewers see whatever Discord shows when you open it between matches. Blur the DM list, usernames and avatars so that friends' names and recent conversations do not appear on stream. Pair this with Streamer Mode's notification options so that banners do not interrupt the broadcast.

**Team meetings and demos.** If you present a product or workflow that happens to involve Discord, blur messages, the channel and DM list and the member list. Colleagues and customers then see the interface without the private conversations around it.

**Recording tutorials.** A recording is permanent, so be more conservative than you would be live. Enable every zone that could show real people or conversations, including images and videos, and review the finished recording before publishing it.

**Moderation.** Moderators often open reports and user details while sharing for a review or training. Blur usernames, avatars and messages so that member information is not shown by accident.

**Working in a shared space.** Blur works for people looking over your shoulder as well as for a screen share. Turn on messages, the DM list and the compose box.

## What blur does not do

Being clear about limits makes the setup safer.

- **It is visual privacy.** It hides what is rendered on the Discord web page. It is not encryption, and it does not protect your account from anyone who already has access to it.
- **It covers the Discord page, not your whole computer.** Other tabs, other applications and operating system notifications are outside its scope. Use the single-window sharing and notification steps above for those.
- **It works in Chrome on the Discord web app.** It does not change the Discord desktop application.
- **It does not send your messages anywhere.** The blur is applied locally in your browser, and Discord messages, usernames and media are not collected by the extension.

## Pre-share checklist

1. Close tabs and applications you do not need to show.
2. Turn on Streamer Mode and its notification options, if you want them.
3. Open the Discord web app and enable the blur zones you need.
4. Turn on the master toggle.
5. Check the channel, the DM list, the member list and the compose box.
6. Share a single window or tab.
7. After the call, turn blur and the extra Streamer Mode options off.

If you share WhatsApp or Slack as well, the same approach applies. See our guides to [blurring WhatsApp messages during a screen share](/blog/how-to-blur-whatsapp-messages-during-screen-share/) and [hiding Slack messages while screen sharing](/blog/hide-slack-messages-screen-sharing/). For an across-app checklist, compare the [Chrome extensions for screen-sharing privacy](/blog/best-chrome-extensions-screen-sharing-privacy/).

## Get set up before your next call

Discord's Streamer Mode protects account details, and single-window sharing narrows what you expose. A blur layer covers the content inside the window itself. [Privacy Blur for Discord](https://amrita-labs.com/privacy-blur-discord/?utm_source=amrita-labs&utm_medium=owned-content&utm_campaign=privacy-blur-discord_blog&utm_content=how-to-blur-discord-messages-during-screen-share-cta) is free to install and runs only on the Discord web app.

Open Discord, enable a few zones and view the page as your audience would. If messages, names and DMs are blurred before you start sharing, you are prepared.

## Frequently asked questions

### How do I blur messages on Discord?

In the Discord web app in Chrome, enable the message and context zones in Privacy Blur for Discord, then confirm the rendered page is blurred before sharing the tab or window.

### How do I hide Discord DMs during screen sharing?

Blur the DM and channel list as well as message text and usernames, then share only the intended browser tab or window. Discord Streamer Mode alone does not hide DM conversations.

### Does Discord Streamer Mode hide messages?

No. Streamer Mode can hide personal account details and control notifications and sounds, but it does not blur channel messages, DM previews, usernames, or server names in the live interface.

### Does it work in the Discord desktop app?

No. Privacy Blur for Discord is a Chrome extension and works only on the Discord browser version. The free settings in the live version do not persist across page reloads.
