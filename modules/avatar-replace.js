import { T as __xT } from "./textTable.js?v=2.8.16";
export function initAvatarReplace(config) {
    const { ENABLE_REPLACE_AVATAR_BTN_KEY = 'themeManager_enableReplaceAvatarBtn', toastr } = config;
    function removeReplaceImageButtons() {
        if (typeof $ !== 'undefined') {
            $('#theme-manager-char-replace-image-btn, .theme-manager-char-replace-image-btn').remove();
            $('#theme-manager-user-replace-image-btn, .theme-manager-user-replace-image-btn').remove();
        }
    }
    function registerReplaceImageButtons() {
        if (localStorage.getItem(ENABLE_REPLACE_AVATAR_BTN_KEY) === 'false') {
            removeReplaceImageButtons();
            return;
        }
        const charBtnExists = document.getElementById('theme-manager-char-replace-image-btn');
        const userBtnExists = document.getElementById('theme-manager-user-replace-image-btn');
        if (charBtnExists && userBtnExists)
            return;
        if (typeof $ === 'undefined')
            return;
        $('.form_create_bottom_buttons_block').each(function () {
            const $container = $(this);
            if ($container.find('#theme-manager-char-replace-image-btn').length === 0) {
                const $btn = $('<div>', {
                    id: 'theme-manager-char-replace-image-btn',
                    class: 'menu_button fa-solid fa-file-image theme-manager-char-replace-image-btn',
                    title: __xT("gnBjJzoMYP9c7IGDUqP"),
                    'data-i18n': __xT("ItdvA7MHUt4Ixd1uedmqOpWaLYd6YagPj_WjEb")
                }).on('click', function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    const addAvatarBtn = document.getElementById('add_avatar_button');
                    if (addAvatarBtn) {
                        addAvatarBtn.click();
                    }
                    else {
                        if (toastr)
                            toastr.warning(__xT("vTyqjZgtkqw2hyqnzIpO_E-JKW2oW15fC6b"));
                    }
                });
                const $deleteBtn = $container.find('#delete_button');
                if ($deleteBtn.length > 0) {
                    $btn.insertBefore($deleteBtn);
                }
                else {
                    $container.append($btn);
                }
            }
        });
        $('.persona_controls_buttons_block').each(function () {
            const $container = $(this);
            if ($container.find('#theme-manager-user-replace-image-btn').length === 0) {
                const $btn = $('<div>', {
                    id: 'theme-manager-user-replace-image-btn',
                    class: 'menu_button fa-solid fa-file-image theme-manager-user-replace-image-btn',
                    title: __xT("dg7R9CBEBXAXAe6Gdiiafp"),
                    'data-i18n': __xT("S6kb5iwaAX7e_ZmCPv8A9-MIl11Iy5FBUXegR84a")
                }).on('click', function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    const personaSetImgBtn = document.getElementById('persona_set_image_button');
                    if (personaSetImgBtn) {
                        personaSetImgBtn.click();
                    }
                    else {
                        const userAvatarInput = document.getElementById('avatar_upload_file');
                        const userAvatarOverwrite = document.getElementById('avatar_upload_overwrite');
                        if (userAvatarInput && userAvatarOverwrite) {
                            const currentPersona = typeof user_avatar !== 'undefined' ? user_avatar : '';
                            userAvatarOverwrite.value = currentPersona;
                            userAvatarInput.click();
                        }
                        else {
                            if (toastr)
                                toastr.warning(__xT("bbybaBvORFwtLl53ZgeXPrHrvpkXllNN"));
                        }
                    }
                });
                const $deletePersonaBtn = $container.find('#persona_delete_button');
                if ($deletePersonaBtn.length > 0) {
                    $btn.insertBefore($deletePersonaBtn);
                }
                else {
                    $container.append($btn);
                }
            }
        });
    }
    function initAvatarReplaceListeners() {
        registerReplaceImageButtons();
        let refresh;
        const schedule = () => {
            clearTimeout(refresh);
            refresh = setTimeout(registerReplaceImageButtons, 100);
        };
        document.addEventListener('click', event => {
            if (event.target.closest('#rightNavDrawerIcon, #avatar-and-name-block, #persona_controls, .character_select, .persona_item, .drawer-icon, #user_avatar_block'))
                schedule();
        });
        const ctx = window.SillyTavern?.getContext?.();
        if (ctx?.eventTypes?.CHAT_CHANGED)
            ctx.eventSource?.on?.(ctx.eventTypes.CHAT_CHANGED, schedule);
        document.addEventListener('themeManager:enableReplaceAvatarBtnChanged', registerReplaceImageButtons);
        window.addEventListener('pagehide', () => clearTimeout(refresh));
    }
    return {
        removeReplaceImageButtons,
        registerReplaceImageButtons,
        initAvatarReplaceListeners
    };
}
