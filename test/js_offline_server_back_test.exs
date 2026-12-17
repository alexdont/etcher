defmodule Etcher.JsOfflineServerBackTest do
  @moduledoc """
  Runs `test/js/offline_server_back_test.js`: back online after working offline —
  reload, or with a laser meter linked a bar instead; a host may take over.
  Skipped when node isn't on PATH.
  """
  use ExUnit.Case, async: true

  @script Path.expand("js/offline_server_back_test.js", __DIR__)

  test "back online: reload unless a meter is linked or the host takes over" do
    case System.find_executable("node") do
      nil ->
        IO.puts("\n[skip] node not found — skipping etcher.js back-online checks")
        assert true

      node ->
        {output, status} = System.cmd(node, [@script], stderr_to_stdout: true)
        assert status == 0, "back-online checks failed:\n\n#{output}"
    end
  end
end
