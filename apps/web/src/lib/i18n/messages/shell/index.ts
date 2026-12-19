import { mergeMessages } from "../../define";
import common from "./common";
import composio from "./composio";
import discord from "./discord";
import email from "./email";
import models from "./models";

/** Keys under the `shell.` prefix. */
export default mergeMessages(common, models, composio, discord, email);
