import appJson from '../../app.json';
import easJson from '../../eas.json';

describe('Android release identity', () => {
  it('is named Strongify with the Play package and an initial version code', () => {
    expect(appJson.expo.name).toBe('Strongify');
    expect(appJson.expo.android.package).toBe('com.jlaurelli.strongify');
    expect(appJson.expo.android.versionCode).toBe(1);
  });
});

describe('EAS build profiles', () => {
  it('keeps version codes on EAS so every production build gets a new one', () => {
    expect(easJson.cli.appVersionSource).toBe('remote');
    expect(easJson.build.production).toMatchObject({ autoIncrement: true });
  });

  it('builds an AAB for production and an internal APK for preview', () => {
    expect(easJson.build.production).not.toHaveProperty('android.buildType');
    expect(easJson.build.preview).toMatchObject({ distribution: 'internal', android: { buildType: 'apk' } });
  });

  it('builds an internal development client', () => {
    expect(easJson.build.development).toMatchObject({ developmentClient: true, distribution: 'internal' });
  });
});
