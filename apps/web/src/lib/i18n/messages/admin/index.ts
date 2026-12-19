import { mergeMessages } from "../../define";
import cards from "./cards";
import cards2 from "./cards2";
import common from "./common";
import members from "./members";
import members2 from "./members2";
import memory from "./memory";
import memory2 from "./memory2";
import mfa from "./mfa";
import mfa2 from "./mfa2";
import provider from "./provider";
import provider2 from "./provider2";
import setup from "./setup";
import setup2 from "./setup2";
import skills from "./skills";
import skills2 from "./skills2";
import system from "./system";
import system2 from "./system2";
import system3 from "./system3";
import tools from "./tools";

/** Keys under the `admin.` prefix: settings, system, tools, setup wizard. */
export default mergeMessages(
  common,
  system,
  system2,
  system3,
  tools,
  mfa,
  mfa2,
  members,
  members2,
  provider,
  provider2,
  memory,
  memory2,
  skills,
  skills2,
  cards,
  cards2,
  setup,
  setup2
);
