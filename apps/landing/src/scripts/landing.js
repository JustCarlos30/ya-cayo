import {
  headerOnScroll,
  heroLight,
  magneticButtons,
  playScenes,
  revealCopy,
} from "./motion.js";
import { mountSim } from "./sim.js";

mountSim();
headerOnScroll();
revealCopy();
heroLight();
magneticButtons();
playScenes();
