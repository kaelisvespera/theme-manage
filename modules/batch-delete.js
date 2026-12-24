import { T as __xT } from "./textTable.js?v=2.8.16";
export function initBatchDelete({ getSelectedForBatch, confirmAction, runChanges, toastr } = {}) {
    async function performBatchDelete() {
        const names = Array.from(getSelectedForBatch());
        if (!names.length)
            return toastr.info(__xT("Y9l-y3C-nOrPzJYuh7LF63lDsHNNEa"));
        if (await confirmAction(__xT("8uMpNn6GU9b7m76eR34wnN0t") + names.length + __xT("-woDCdTTX3vDtRVb"))) {
            await runChanges(names.map(from => ({ from, to: null })));
        }
    }
    return { performBatchDelete };
}
