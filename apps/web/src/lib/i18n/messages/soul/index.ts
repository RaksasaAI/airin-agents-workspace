import { mergeMessages } from "../../define";
import groups from "./groups";
import groups2 from "./groups2";
import mcp from "./mcp";
import mcp2 from "./mcp2";
import mcp3 from "./mcp3";
import profiles from "./profiles";
import tools from "./tools";
import tools2 from "./tools2";
import vault from "./vault";

/** Keys under the `soul.` prefix. */
export default mergeMessages(
  groups,
  groups2,
  mcp,
  mcp2,
  mcp3,
  profiles,
  tools,
  tools2,
  vault
);
