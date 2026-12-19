import { mergeMessages } from "../../define";
import auth from "./auth";
import files from "./files";
import groups from "./groups";
import hub from "./hub";
import meet from "./meet";
import meet2 from "./meet2";
import misc from "./misc";
import plugins from "./plugins";
import settings from "./settings";
import skill from "./skill";
import status from "./status";
import team from "./team";

/** Keys under the `pages.` prefix, one file per page group. */
export default mergeMessages(
  meet,
  meet2,
  status,
  team,
  skill,
  groups,
  files,
  settings,
  auth,
  hub,
  plugins,
  misc
);
