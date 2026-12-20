package main

import (
	"errors"

	"github.com/pocketbase/pocketbase"
	"github.com/spf13/cobra"
)

func registerMailCheckCommand(app *pocketbase.PocketBase, source mailSource) {
	app.RootCmd.AddCommand(&cobra.Command{
		Use:          "mail-check",
		Short:        "Check that the mailbox with approvers' replies can be read",
		Long:         "Signs in to the mailbox set with EWS_* or IMAP_* and reads it. Changes and stores nothing.",
		Args:         cobra.NoArgs,
		SilenceUsage: true,
		RunE: func(cmd *cobra.Command, _ []string) error {
			if source == nil {
				return errors.New("no mailbox is configured: set EWS_URL or IMAP_HOST, then recreate the container")
			}
			passed := func(step string) { cmd.Println("OK  " + step) }
			if err := source.check(passed); err != nil {
				return err
			}
			cmd.Println("    Replies are sent to " + env("REPLY_TO", app.Settings().Meta.SenderAddress) + ", which must end up in this mailbox")
			return nil
		},
	})
}
