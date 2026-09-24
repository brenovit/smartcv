import type { ParsedVoiceCommand } from "./types";

/**
 * Parses user voice transcript to determine if it is an Accept/Reject voice command
 * for a pending diff proposal or a new document mutation request.
 */
export function parseVoiceCommand(
  transcript: string,
  hasPendingProposal: boolean
): ParsedVoiceCommand {
  const clean = transcript.trim().toLowerCase().replace(/[.,!?;:]+$/, "");

  if (hasPendingProposal) {
    // Regex for acceptance commands
    const acceptPatterns = [
      /^(accept|apply|approve|looks good|looks great|yes|confirm|do it|save it|keep it|accept change|accept changes|accept the change|accept the changes|apply change|apply changes|apply the change|apply the changes)$/i,
      /^please (accept|apply|approve|confirm)( the changes?)?$/i,
      /^(yes please|sounds good|that looks good|i like it)$/i,
    ];

    for (const pattern of acceptPatterns) {
      if (pattern.test(clean)) {
        return {
          type: "accept",
          rawText: transcript,
        };
      }
    }

    // Regex for rejection commands
    const rejectPatterns = [
      /^(reject|discard|cancel|no|revert|drop it|undo|reject change|reject changes|reject the change|reject the changes|discard change|discard changes|discard the change|discard the changes)$/i,
      /^please (reject|discard|cancel|revert)( the changes?)?$/i,
      /^(no thanks|don't apply|dont apply|dismiss)$/i,
    ];

    for (const pattern of rejectPatterns) {
      if (pattern.test(clean)) {
        return {
          type: "reject",
          rawText: transcript,
        };
      }
    }
  }

  // If starts with "change ..." or contains modifications, or general prompt
  return {
    type: "mutation",
    rawText: transcript,
    promptText: transcript,
  };
}
