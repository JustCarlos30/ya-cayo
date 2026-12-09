import {
  drawExampleQr,
  followNewMessages,
  mountChatChrome,
} from "./chat-chrome.js";
import { $$, onceVisible, reduce } from "./dom.js";
import {
  depth,
  headerOnScroll,
  liveFields,
  magneticButtons,
  revealCopy,
  rotateVerbs,
} from "./motion.js";
import { mountTabs, playScene } from "./scenes.js";

mountChatChrome();
drawExampleQr();
followNewMessages(reduce);
mountTabs();
headerOnScroll();
rotateVerbs();
revealCopy();
liveFields();
depth();
magneticButtons();
onceVisible($$(".stage"), (st) => {
  st.classList.add("lit");
  if (st.hasAttribute("data-play")) playScene(st);
});
