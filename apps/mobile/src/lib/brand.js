// THE NAME OF THE APP, in one place. Everything a person reads gets it from
// here: the name under the icon and the photo permission text (app.config.ts fills {app} in app.json) and every app
// text (lib/i18n.ts and lib/feedback-text.ts write {app}). To change the name, change this one line.
// Not the brand, never changed with it: promovote.com links and mail, the promovote:// scheme, the bundle and package id,
// storage keys, API names. Turkish texts put no ending on {app}: the ending would depend on the name.
// Plain JavaScript because app.config.ts, the app and node --test all read it.
const APP_NAME = 'WillHype';
// The name before this one, only for the one time card after the update (ui/NameCard): texts write {old}.
const OLD_NAME = 'PromoVote';

/** @param {string} s */
const withName = (s) => s.split('{app}').join(APP_NAME).split('{old}').join(OLD_NAME);

module.exports = { APP_NAME, OLD_NAME, withName };
