use kitor_steam::installation;

#[test]
fn installed_build_is_only_ready_after_steam_finishes_updating() {
    for (flags, ready, idle) in [
        ("4", true, true),
        ("6", false, true),
        ("1026", false, false),
    ] {
        let manifest = format!(
            r#""AppState" {{
                "appid" "391540"
                "installdir" "Undertale"
                "buildid" "123456"
                "TargetBuildID" "234567"
                "StateFlags" "{flags}"
            }}"#
        );
        let state = installation(manifest.as_bytes(), 391540, "Undertale").unwrap();
        assert_eq!(state.build, 123456);
        assert_eq!(state.ready, ready);
        assert_eq!(state.idle, idle);
        assert!(state.public_branch);
    }
}

#[test]
fn steam_beta_branch_is_not_treated_as_public() {
    let manifest = br#""AppState" {
        "appid" "391540"
        "installdir" "Undertale"
        "buildid" "123456"
        "StateFlags" "4"
        "UserConfig" { "BetaKey" "previous-version" }
    }"#;
    let state = installation(manifest, 391540, "Undertale").unwrap();
    assert!(state.ready);
    assert!(!state.public_branch);
}
