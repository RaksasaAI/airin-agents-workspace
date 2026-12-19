import { mergeMessages } from "../../define";
import automations from "./automations";
import automations2 from "./automations2";
import design from "./design";
import files from "./files";
import plugins from "./plugins";

/** Keys under the `studio.` prefix. */
export default mergeMessages(files, plugins, design, automations, automations2);
