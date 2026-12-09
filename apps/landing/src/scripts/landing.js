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
} from "./motion.js";
import { mountTabs, playScene } from "./scenes.js";
import { mountSim } from "./sim.js";

mountChatChrome();
drawExampleQr();
followNewMessages(reduce);
mountTabs();
mountSim();
headerOnScroll();
revealCopy();
liveFields();
depth();
magneticButtons();
onceVisible($$(".stage"), (st) => {
  st.classList.add("lit");
  if (st.hasAttribute("data-play")) playScene(st);
});
